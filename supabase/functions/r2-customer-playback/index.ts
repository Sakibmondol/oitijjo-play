import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { excludeEpisodeMovies, toCustomerMovie } from "../_shared/r2-customer-catalog.ts";

const corsHeaders = {
  ...supabaseCorsHeaders,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const decodeBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

async function decryptCredentials(payload: string) {
  const rawKey = Deno.env.get("R2_CREDENTIALS_ENCRYPTION_KEY");
  if (!rawKey) throw new Error("R2 credential encryption is not configured.");
  const [version, encodedIv, encodedCiphertext] = payload.split(":");
  if (version !== "v1" || !encodedIv || !encodedCiphertext) throw new Error("Stored R2 credentials cannot be decrypted.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawKey));
  const key = await crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["decrypt"]);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decodeBase64(encodedIv) }, key, decodeBase64(encodedCiphertext));
  const parsed: unknown = JSON.parse(new TextDecoder().decode(plaintext));
  if (!isRecord(parsed) || typeof parsed.accessKeyId !== "string" || typeof parsed.secretAccessKey !== "string") {
    throw new Error("Stored R2 credentials have an invalid format.");
  }
  return { accessKeyId: parsed.accessKeyId, secretAccessKey: parsed.secretAccessKey };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);

  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "মুভির তালিকা বা ভিডিও যাচাই করা যাচ্ছে না।" }, 500);

  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: "অনুরোধের তথ্য পড়া যায়নি।" }, 400); }
  if (!isRecord(body)) return json({ error: "অনুরোধের তথ্য সঠিক নয়।" }, 400);
  // Public catalog: titles and posters only (safe projection, no storage locations). Playback below still requires sign-in.
  if (body.action === "list-movies") {
    const serverClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await serverClient.from("r2_movies")
      .select("id,title,description,poster_url,file_size,is_premium,genre,uploaded_at")
      .eq("upload_status", "uploaded")
      .order("uploaded_at", { ascending: false });
    if (error) {
      console.error("Customer movie catalog could not be loaded:", error.message);
      return json({ error: "মুভির তালিকা আনা যায়নি।" }, 500);
    }
    // Episode files share this catalog (episodes.r2_movie_id links here);
    // they belong to their series/genre, not the customer movie listing.
    const { data: episodeRows, error: episodeError } = await serverClient.from("episodes")
      .select("r2_movie_id")
      .not("r2_movie_id", "is", null);
    if (episodeError) {
      console.error("Episode catalog links could not be loaded:", episodeError.message);
      return json({ error: "মুভির তালিকা আনা যায়নি।" }, 500);
    }
    const movies = excludeEpisodeMovies(
      (data ?? []).map((movie) => toCustomerMovie(movie as Record<string, unknown>)),
      (episodeRows ?? []).map((row) => (row as { r2_movie_id: string | null }).r2_movie_id),
    );
    return json({ movies });
  }

  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!token || !anon) return json({ error: "লগইন সেশন যাচাই করা যায়নি।" }, 401);

  const authClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(token);
  if (authError || !user) return json({ error: "ভিডিও দেখতে প্রথমে লগইন করুন।" }, 401);

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (typeof body.movieId !== "string" || !uuidPattern.test(body.movieId)) {
    return json({ error: "ভিডিওর তথ্য সঠিক নয়।" }, 400);
  }
  if (body.episodeId !== undefined && body.episodeId !== null && (typeof body.episodeId !== "string" || !uuidPattern.test(body.episodeId))) {
    return json({ error: "পর্বের তথ্য সঠিক নয়।" }, 400);
  }
  const episodeId = typeof body.episodeId === "string" ? body.episodeId : null;

  const serverClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await serverClient.rpc("r2_get_playback_target_for_user", {
    _movie_id: body.movieId,
    _episode_id: episodeId,
    _user_id: user.id,
  });
  if (error || !data?.length) {
    const status = error?.code === "42501" ? 403 : error?.code === "P0002" ? 404 : 400;
    return json({ error: error?.message || "ভিডিও এখন পাওয়া যাচ্ছে না." }, status);
  }

  const target = data[0] as {
    storage_connection_id: string;
    bucket_name: string;
    object_key: string;
    encrypted_credentials: string;
    account_id: string;
    endpoint_url: string;
  };
  const { data: connection, error: connectionError } = await serverClient.from("r2_storage_connections")
    .select("id,account_id,bucket_name,endpoint_url,is_enabled,archived_at")
    .eq("id", target.storage_connection_id).maybeSingle();
  if (connectionError || !connection || !connection.is_enabled || connection.archived_at) {
    return json({ error: "ভিডিও স্টোরেজটি এই মুহূর্তে বন্ধ আছে।" }, 503);
  }

  try {
    const credentials = await decryptCredentials(target.encrypted_credentials);
    const s3 = new AwsClient({ ...credentials, service: "s3", region: "auto" });
    const keyPath = target.object_key.split("/").map(encodeURIComponent).join("/");
    const signedUrl = new URL(`${connection.endpoint_url.replace(/\/$/, "")}/${encodeURIComponent(connection.bucket_name)}/${keyPath}`);
    signedUrl.searchParams.set("X-Amz-Expires", "900");
    const signed = await s3.sign(new Request(signedUrl), { aws: { signQuery: true } });
    return json({ url: signed.url, expiresIn: 900 });
  } catch (error) {
    console.error("R2 playback URL generation failed:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "ভিডিওর নিরাপদ লিংক তৈরি করা যায়নি।" }, 502);
  }
});