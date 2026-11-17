import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/cloudflare/client/v4";
const MAX_UPLOAD_BYTES = 300 * 1024 * 1024;
const PAGE_SIZE = 100;
const ALLOWED_VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "mkv", "avi"]);
const corsHeaders = {
  ...supabaseCorsHeaders,
  "Access-Control-Allow-Headers": `${supabaseCorsHeaders["Access-Control-Allow-Headers"]}, x-r2-action, x-r2-file-name`,
};

type CloudflareEnvelope = {
  success?: boolean;
  errors?: Array<{ message?: string; code?: number }>;
  result?: unknown;
  result_info?: { cursor?: string };
};

class ProviderError extends Error {
  status: number;
  details: string;
  permission: string;

  constructor(status: number, details: string, permission: string) {
    super("Cloudflare request failed");
    this.status = status;
    this.details = details;
    this.permission = permission;
  }
}

const jsonResponse = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const providerHeaders = () => {
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
  const cloudflareApiKey = Deno.env.get("CLOUDFLARE_API_KEY");
  if (!lovableApiKey || !cloudflareApiKey) throw new Error("Cloudflare সংযোগের তথ্য পাওয়া যাচ্ছে না।");
  return {
    Authorization: `Bearer ${lovableApiKey}`,
    "X-Connection-Api-Key": cloudflareApiKey,
    "Content-Type": "application/json",
  };
};

const readCloudflare = async (path: string, options: RequestInit, permission: string) => {
  const response = await fetch(`${GATEWAY_URL}${path}`, {
    ...options,
    headers: { ...providerHeaders(), ...options.headers },
  });
  const rawBody = await response.text();
  let envelope: CloudflareEnvelope | null = null;
  try {
    envelope = JSON.parse(rawBody) as CloudflareEnvelope;
  } catch {
    envelope = null;
  }

  if (!response.ok || envelope?.success === false || !envelope) {
    const providerMessage = envelope?.errors?.map((item) => item.message).filter(Boolean).join("; ") || rawBody || "Provider returned an empty response.";
    throw new ProviderError(response.status, providerMessage, permission);
  }
  return envelope;
};

const safeInteger = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
const encodedObjectKey = (key: string) => key.split("/").map((segment) => encodeURIComponent(segment)).join("/");

const sendProviderError = (error: ProviderError) => jsonResponse({
  error: error.status === 403
    ? "Cloudflare R2-এর জন্য API টোকেনে প্রয়োজনীয় অনুমতি নেই।"
    : "Cloudflare R2 থেকে তথ্য পাওয়া যায়নি।",
  status: error.status,
  details: error.details,
  requiredPermission: error.permission,
}, error.status || 502);

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);

  const authorization = request.headers.get("Authorization") ?? "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!accessToken) return jsonResponse({ error: "অ্যাডমিন হিসেবে প্রবেশ করুন।" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) return jsonResponse({ error: "অ্যাডমিন যাচাই করা যাচ্ছে না।" }, 500);

  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !user) return jsonResponse({ error: "আপনার সেশনটি মেয়াদোত্তীর্ণ। আবার প্রবেশ করুন।" }, 401);

  const { data: role, error: roleError } = await authClient
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (roleError || !role) return jsonResponse({ error: "শুধু অ্যাডমিন এই সুবিধা ব্যবহার করতে পারবেন।" }, 403);

  const accountId = Deno.env.get("CLOUDFLARE_R2_ACCOUNT_ID")?.trim() ?? "";
  const bucketName = Deno.env.get("CLOUDFLARE_R2_BUCKET")?.trim() ?? "";
  if (!/^[a-f0-9]{32}$/i.test(accountId) || !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucketName)) {
    return jsonResponse({ error: "R2 account ID বা bucket name-এর সেটিংস সঠিক নয়।" }, 500);
  }

  const accountPath = `/accounts/${accountId}/r2`;
  const r2Action = request.headers.get("x-r2-action");

  if (r2Action === "upload") {
    const originalName = request.headers.get("x-r2-file-name") ?? "";
    let fileName = originalName;
    try {
      fileName = decodeURIComponent(originalName);
    } catch {
      return jsonResponse({ error: "ভিডিও ফাইলের নাম সঠিক নয়।" }, 400);
    }
    const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
    const contentType = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() || "application/octet-stream";
    if (!fileName || fileName.length > 255 || (!contentType.startsWith("video/") && !ALLOWED_VIDEO_EXTENSIONS.has(extension))) {
      return jsonResponse({ error: "শুধু ভিডিও ফাইল আপলোড করা যাবে।" }, 400);
    }
    const declaredSize = Number(request.headers.get("Content-Length") ?? "0");
    if (declaredSize > MAX_UPLOAD_BYTES) return jsonResponse({ error: "Cloudflare-এর এই আপলোড পদ্ধতিতে একটি ফাইল সর্বোচ্চ 300 MB হতে পারে।" }, 413);
    if (!request.body) return jsonResponse({ error: "আপলোডের জন্য কোনো ফাইল পাওয়া যায়নি।" }, 400);

    const fileBytes = new Uint8Array(await request.arrayBuffer());
    if (fileBytes.byteLength === 0) return jsonResponse({ error: "খালি ফাইল আপলোড করা যাবে না।" }, 400);
    if (fileBytes.byteLength > MAX_UPLOAD_BYTES) return jsonResponse({ error: "Cloudflare-এর এই আপলোড পদ্ধতিতে একটি ফাইল সর্বোচ্চ 300 MB হতে পারে।" }, 413);

    const safeExtension = /^[a-z0-9]{1,8}$/.test(extension) ? extension : "mp4";
    const safeBaseName = fileName
      .replace(/\.[^.]*$/, "")
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "video";
    const objectKey = `videos/${Date.now()}-${crypto.randomUUID()}-${safeBaseName}.${safeExtension}`;
    const objectPath = `${accountPath}/buckets/${encodeURIComponent(bucketName)}/objects/${encodedObjectKey(objectKey)}`;

    try {
      const envelope = await readCloudflare(objectPath, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: fileBytes,
      }, "Workers R2 Storage Write (Cloudflare dashboard-এ Edit নামে দেখানো হতে পারে)");
      const result = envelope.result as { key?: string; size?: number; etag?: string } | null;
      return jsonResponse({
        uploaded: true,
        object: {
          key: result?.key ?? objectKey,
          size: safeInteger(result?.size) || fileBytes.byteLength,
          etag: result?.etag ?? null,
          contentType,
        },
      });
    } catch (error) {
      if (error instanceof ProviderError) return sendProviderError(error);
      console.error("Cloudflare R2 upload failed:", error instanceof Error ? error.message : "Unknown error");
      return jsonResponse({ error: "ভিডিওটি R2-তে আপলোড করা যায়নি।" }, 502);
    }
  }

  let body: { action?: unknown };
  try {
    body = await request.json() as { action?: unknown };
  } catch {
    return jsonResponse({ error: "অনুরোধের তথ্য পড়া যায়নি।" }, 400);
  }
  if (body.action !== "overview") return jsonResponse({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 400);

  try {
    const metricsEnvelope = await readCloudflare(`${accountPath}/metrics`, { method: "GET" }, "Workers R2 Storage Read");
    const bucketEnvelope = await readCloudflare(`${accountPath}/buckets/${encodeURIComponent(bucketName)}`, { method: "GET" }, "Workers R2 Storage Read");
    const objectEnvelope = await readCloudflare(
      `${accountPath}/buckets/${encodeURIComponent(bucketName)}/objects?per_page=${PAGE_SIZE}`,
      { method: "GET" },
      "Workers R2 Storage Read",
    );

    const metrics = metricsEnvelope.result as {
      standard?: { published?: { payloadSize?: number; objects?: number } };
      infrequentAccess?: { published?: { payloadSize?: number; objects?: number } };
    } | null;
    const standard = metrics?.standard?.published;
    const infrequentAccess = metrics?.infrequentAccess?.published;
    const usedBytes = safeInteger(standard?.payloadSize) + safeInteger(infrequentAccess?.payloadSize);
    const publishedObjects = safeInteger(standard?.objects) + safeInteger(infrequentAccess?.objects);
    const bucket = bucketEnvelope.result as { name?: string; location?: string; creation_date?: string } | null;
    const objectsResult = objectEnvelope.result;
    const objects = Array.isArray(objectsResult) ? objectsResult : [];
    const videoObjects = objects
      .map((item) => item as { key?: string; size?: number; last_modified?: string; http_metadata?: { contentType?: string }; etag?: string })
      .filter((item) => typeof item.key === "string")
      .filter((item) => {
        const extension = item.key?.split(".").pop()?.toLowerCase() ?? "";
        return ALLOWED_VIDEO_EXTENSIONS.has(extension) || item.http_metadata?.contentType?.startsWith("video/");
      })
      .map((item) => ({
        key: item.key ?? "",
        size: safeInteger(item.size),
        lastModified: item.last_modified ?? null,
        contentType: item.http_metadata?.contentType ?? null,
        etag: item.etag ?? null,
      }));

    return jsonResponse({
      accountUsageBytes: usedBytes,
      accountObjectCount: publishedObjects,
      bucket: {
        name: bucket?.name ?? bucketName,
        location: bucket?.location ?? null,
        createdAt: bucket?.creation_date ?? null,
      },
      videos: videoObjects,
      lastCheckedAt: new Date().toISOString(),
      note: "Cloudflare-এর R2 storage metrics সাম্প্রতিক আপলোডের পর আপডেট হতে কিছুটা সময় নিতে পারে।",
    });
  } catch (error) {
    if (error instanceof ProviderError) return sendProviderError(error);
    console.error("Cloudflare R2 overview failed:", error instanceof Error ? error.message : "Unknown error");
    return jsonResponse({ error: "Cloudflare R2 থেকে তথ্য পাওয়া যায়নি।" }, 502);
  }
});