import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/cloudflare/client/v4";
const MAX_UPLOAD_BYTES = 5 * 1024 ** 3;
const PAGE_SIZE = 50;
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
const escapeXml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

const getS3Client = () => {
  const accessKeyId = Deno.env.get("CLOUDFLARE_R2_ACCESS_KEY_ID");
  const secretAccessKey = Deno.env.get("CLOUDFLARE_R2_SECRET_ACCESS_KEY");
  if (!accessKeyId || !secretAccessKey) throw new Error("R2 S3 access credentials are missing.");
  return new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" });
};

const getR2ObjectUrl = (accountId: string, bucket: string, key?: string) => {
  const baseUrl = `https://${accountId}.r2.cloudflarestorage.com/${encodeURIComponent(bucket)}`;
  return key ? `${baseUrl}/${encodedObjectKey(key)}` : baseUrl;
};

const getCorsRules = (xml: string) => {
  const rules: Array<{ origins: string[]; methods: string[] }> = [];
  for (const match of xml.matchAll(/<CORSRule>([\s\S]*?)<\/CORSRule>/gi)) {
    const body = match[1] ?? "";
    const valuesFor = (tag: string) => [...body.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "gi"))]
      .map((value) => value[1]?.replaceAll("&amp;", "&").trim() ?? "")
      .filter(Boolean);
    rules.push({ origins: valuesFor("AllowedOrigin"), methods: valuesFor("AllowedMethod") });
  }
  return rules;
};

const getBucketCorsXml = async (r2: AwsClient, accountId: string, bucketName: string) => {
  const response = await r2.fetch(`${getR2ObjectUrl(accountId, bucketName)}?cors`);
  const xml = await response.text();
  if (response.ok) return xml;
  if (response.status === 404 && /NoSuchCORSConfiguration/i.test(xml)) return "<CORSConfiguration></CORSConfiguration>";
  throw new Error(`R2 bucket CORS could not be read [${response.status}]: ${xml}`);
};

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
    if (!Number.isFinite(declaredSize) || declaredSize <= 0) return jsonResponse({ error: "ভিডিও ফাইলের আকার যাচাই করা যায়নি।" }, 400);
    if (declaredSize > MAX_UPLOAD_BYTES) return jsonResponse({ error: "একটি ভিডিও ফাইল সর্বোচ্চ 5 GiB হতে পারে।" }, 413);

    const safeExtension = /^[a-z0-9]{1,8}$/.test(extension) ? extension : "mp4";
    const safeBaseName = fileName
      .replace(/\.[^.]*$/, "")
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "video";
    const objectKey = `videos/${Date.now()}-${crypto.randomUUID()}-${safeBaseName}.${safeExtension}`;

    try {
      const r2 = getS3Client();
      const uploadUrl = new URL(getR2ObjectUrl(accountId, bucketName, objectKey));
      uploadUrl.searchParams.set("X-Amz-Expires", "900");
      const signedRequest = await r2.sign(new Request(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
      }), { aws: { signQuery: true } });
      return jsonResponse({ uploadUrl: signedRequest.url, key: objectKey, contentType, expiresIn: 900 });
    } catch (error) {
      console.error("Cloudflare R2 upload failed:", error instanceof Error ? error.message : "Unknown error");
      return jsonResponse({ error: "ভিডিওটি R2-তে আপলোড করা যায়নি।" }, 502);
    }
  }

  if (r2Action === "download") {
    let body: { key?: unknown };
    try {
      body = await request.json() as { key?: unknown };
    } catch {
      return jsonResponse({ error: "অনুরোধের তথ্য পড়া যায়নি।" }, 400);
    }
    if (typeof body.key !== "string" || !body.key.startsWith("videos/") || body.key.length > 1024 || body.key.includes("..")) {
      return jsonResponse({ error: "ভিডিও ফাইলটি পাওয়া যায়নি।" }, 400);
    }
    try {
      const r2 = getS3Client();
      const downloadUrl = new URL(getR2ObjectUrl(accountId, bucketName, body.key));
      downloadUrl.searchParams.set("X-Amz-Expires", "900");
      const signedRequest = await r2.sign(new Request(downloadUrl), { aws: { signQuery: true } });
      return jsonResponse({ downloadUrl: signedRequest.url, expiresIn: 900 });
    } catch (error) {
      console.error("Cloudflare R2 download link failed:", error instanceof Error ? error.message : "Unknown error");
      return jsonResponse({ error: "ভিডিও লিংক তৈরি করা যায়নি।" }, 502);
    }
  }

  if (r2Action === "configure-cors") {
    let body: { confirm?: unknown };
    try {
      body = await request.json() as { confirm?: unknown };
    } catch {
      return jsonResponse({ error: "অনুরোধের তথ্য পড়া যায়নি।" }, 400);
    }
    if (body.confirm !== true) return jsonResponse({ error: "আপলোড চালু করার আগে নিশ্চিত করুন।" }, 400);
    const origin = request.headers.get("Origin") ?? "";
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      return jsonResponse({ error: "এই ঠিকানা থেকে আপলোড চালু করা যাচ্ছে না।" }, 400);
    }
    const allowedHosts = new Set(["oitijjo-play.lovable.app", "id-preview--124e7b7f-9b74-4d77-a7c7-becb48098a19.lovable.app", "localhost"]);
    if ((parsedOrigin.protocol !== "https:" && parsedOrigin.hostname !== "localhost") || !allowedHosts.has(parsedOrigin.hostname)) {
      return jsonResponse({ error: "এই সাইটের জন্য ব্রাউজার আপলোড চালু করা যাচ্ছে না।" }, 400);
    }

    try {
      const r2 = getS3Client();
      const currentXml = await getBucketCorsXml(r2, accountId, bucketName);
      const rules = getCorsRules(currentXml);
      const alreadyAllowsUploads = rules.some((rule) => rule.origins.includes(origin) && rule.methods.includes("PUT"));
      if (!alreadyAllowsUploads) {
        const addedRule = `<CORSRule><AllowedOrigin>${escapeXml(origin)}</AllowedOrigin><AllowedMethod>PUT</AllowedMethod><AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>content-type</AllowedHeader><ExposeHeader>ETag</ExposeHeader><MaxAgeSeconds>3600</MaxAgeSeconds></CORSRule>`;
        const mergedXml = currentXml.replace(/<\/CORSConfiguration>/i, `${addedRule}</CORSConfiguration>`);
        const response = await r2.fetch(`${getR2ObjectUrl(accountId, bucketName)}?cors`, {
          method: "PUT",
          headers: { "Content-Type": "application/xml" },
          body: mergedXml,
        });
        const resultText = await response.text();
        if (!response.ok) throw new Error(`R2 bucket CORS update failed [${response.status}]: ${resultText}`);
      }
      return jsonResponse({ configured: true, rules: [...rules, ...(alreadyAllowsUploads ? [] : [{ origins: [origin], methods: ["PUT", "GET", "HEAD"] }])] });
    } catch (error) {
      console.error("Cloudflare R2 CORS update failed:", error instanceof Error ? error.message : "Unknown error");
      return jsonResponse({ error: "R2 bucket-এর ব্রাউজার আপলোড সেটিংস বদলানো যায়নি। R2 S3 key-এর CORS লেখার অনুমতি যাচাই করুন।" }, 502);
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