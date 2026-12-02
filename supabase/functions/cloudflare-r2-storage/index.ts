import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { allowsR2Upload, appendR2UploadOrigin, isMissingR2CorsConfig, type R2CorsRule } from "../_shared/r2-cors.ts";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/cloudflare/client/v4";
const MAX_UPLOAD_BYTES = 5 * 1024 ** 3;
const PAGE_SIZE = 50;
const ALLOWED_VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "mkv", "avi"]);
const corsHeaders = {
  ...supabaseCorsHeaders,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

const safeInteger = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
const encodedObjectKey = (key: string) => key.split("/").map((segment) => encodeURIComponent(segment)).join("/");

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

const getR2Metrics = async (accountId: string, bucketName: string) => {
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
  const cloudflareApiKey = Deno.env.get("CLOUDFLARE_API_KEY");
  if (!lovableApiKey || !cloudflareApiKey) throw new Error("Cloudflare সংযোগের তথ্য পাওয়া যাচ্ছে না।");

  const query = `query R2StorageOverview($accountTag: String!, $since: Time!, $until: Time!, $bucketName: String!) {
    viewer {
      accounts(filter: { accountTag: $accountTag }) {
        r2StorageAdaptiveGroups(
          limit: 1
          filter: { datetime_geq: $since, datetime_leq: $until, bucketName: $bucketName }
          orderBy: [datetime_DESC]
        ) {
          max { payloadSize objectCount uploadCount metadataSize }
          dimensions { datetime }
        }
      }
    }
  }`;
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const response = await fetch("https://connector-gateway.lovable.dev/cloudflare/client/v4/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableApiKey}`,
      "X-Connection-Api-Key": cloudflareApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables: {
        accountTag: accountId,
        since: thirtyDaysAgo.toISOString(),
        until: now.toISOString(),
        bucketName,
      },
    }),
  });
  const rawBody = await response.text();
  let envelope: {
    errors?: Array<{ message?: string }>;
    data?: { viewer?: { accounts?: Array<{ r2StorageAdaptiveGroups?: Array<{ max?: { payloadSize?: number; objectCount?: number; uploadCount?: number; metadataSize?: number }; dimensions?: { datetime?: string } }> }> } };
  } | null = null;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    envelope = null;
  }
  const errors = envelope?.errors?.map((error) => error.message).filter(Boolean).join("; ");
  if (!response.ok || errors || !envelope) {
    throw new ProviderError(response.status || 502, errors || rawBody || "Analytics returned an empty response.", "Analytics Read");
  }
  return envelope.data?.viewer?.accounts?.[0]?.r2StorageAdaptiveGroups?.[0] ?? null;
};

const getCloudflareCorsRules = async (accountId: string, bucketName: string): Promise<R2CorsRule[]> => {
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
  const cloudflareApiKey = Deno.env.get("CLOUDFLARE_API_KEY");
  if (!lovableApiKey || !cloudflareApiKey) throw new Error("Cloudflare সংযোগের তথ্য পাওয়া যাচ্ছে না।");

  const response = await fetch(`${GATEWAY_URL}/accounts/${accountId}/r2/buckets/${encodeURIComponent(bucketName)}/cors`, {
    headers: {
      Authorization: `Bearer ${lovableApiKey}`,
      "X-Connection-Api-Key": cloudflareApiKey,
      "Content-Type": "application/json",
    },
  });
  const rawBody = await response.text();
  let envelope: { success?: boolean; errors?: Array<{ code?: number; message?: string }>; result?: { rules?: R2CorsRule[] } } | null = null;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    envelope = null;
  }
  if (isMissingR2CorsConfig(response.status, envelope?.errors)) return [];
  const errors = envelope?.errors?.map((error) => error.message).filter(Boolean).join("; ");
  if (!response.ok || !envelope?.success) {
    throw new ProviderError(response.status || 502, errors || rawBody || "Cloudflare returned an empty CORS response.", "R2 bucket CORS Read/Edit");
  }
  if (!envelope.result) throw new ProviderError(502, rawBody || "Cloudflare returned an empty CORS response.", "R2 bucket CORS Read/Edit");
  return Array.isArray(envelope.result.rules) ? envelope.result.rules : [];
};

const updateCloudflareCorsRules = async (accountId: string, bucketName: string, rules: R2CorsRule[]) => {
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
  const cloudflareApiKey = Deno.env.get("CLOUDFLARE_API_KEY");
  if (!lovableApiKey || !cloudflareApiKey) throw new Error("Cloudflare সংযোগের তথ্য পাওয়া যাচ্ছে না।");

  const response = await fetch(`${GATEWAY_URL}/accounts/${accountId}/r2/buckets/${encodeURIComponent(bucketName)}/cors`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${lovableApiKey}`,
      "X-Connection-Api-Key": cloudflareApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rules }),
  });
  const rawBody = await response.text();
  let envelope: { success?: boolean; errors?: Array<{ message?: string }> } | null = null;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    envelope = null;
  }
  const errors = envelope?.errors?.map((error) => error.message).filter(Boolean).join("; ");
  if (!response.ok || !envelope?.success) {
    throw new ProviderError(response.status || 502, errors || rawBody || "Cloudflare rejected the CORS update.", "R2 bucket CORS Edit");
  }
};

const xmlValue = (xml: string, tag: string) => {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`<${escapedTag}>([\\s\\S]*?)<\\/${escapedTag}>`, "i").exec(xml);
  return match?.[1]
    ?.replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .trim() ?? "";
};

const listVideoObjects = async (r2: AwsClient, accountId: string, bucketName: string) => {
  const url = new URL(getR2ObjectUrl(accountId, bucketName));
  url.searchParams.set("list-type", "2");
  url.searchParams.set("max-keys", String(PAGE_SIZE));
  url.searchParams.set("prefix", "videos/");
  const response = await r2.fetch(url.toString());
  const xml = await response.text();
  if (!response.ok) throw new ProviderError(response.status, xml, "Workers R2 Storage Read");

  return [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/gi)]
    .map((match) => {
      const item = match[1] ?? "";
      const key = xmlValue(item, "Key");
      const extension = key.split(".").pop()?.toLowerCase() ?? "";
      if (!key || !ALLOWED_VIDEO_EXTENSIONS.has(extension)) return null;
      return {
        key,
        size: safeInteger(Number(xmlValue(item, "Size"))),
        lastModified: xmlValue(item, "LastModified") || null,
        etag: xmlValue(item, "ETag").replace(/^"|"$/g, "") || null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
};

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

  let body: { action?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown; key?: unknown; confirm?: unknown };
  try {
    body = await request.json() as { action?: unknown };
  } catch {
    return jsonResponse({ error: "অনুরোধের তথ্য পড়া যায়নি।" }, 400);
  }

  if (body.action === "upload") {
    const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
    const contentType = typeof body.contentType === "string" ? body.contentType.split(";")[0]?.trim().toLowerCase() : "";
    const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
    const size = safeInteger(body.size);
    if (!fileName || fileName.length > 255 || !ALLOWED_VIDEO_EXTENSIONS.has(extension)) {
      return jsonResponse({ error: "শুধু ভিডিও ফাইল আপলোড করা যাবে।" }, 400);
    }
    if (size <= 0) return jsonResponse({ error: "খালি ভিডিও আপলোড করা যাবে না।" }, 400);
    if (size > MAX_UPLOAD_BYTES) return jsonResponse({ error: "একটি ভিডিও ফাইল সর্বোচ্চ 5 GiB হতে পারে।" }, 413);
    const origin = request.headers.get("Origin") ?? "";
    try {
      const rules = await getCloudflareCorsRules(accountId, bucketName);
      if (!allowsR2Upload(rules, origin)) {
        return jsonResponse({ error: "এই সাইটের R2 bucket upload permission চালু নেই। আগে অনুমতি চালু করুন।" }, 403);
      }
    } catch (error) {
      console.error("Cloudflare R2 upload permission check failed:", error instanceof Error ? error.message : "Unknown error");
      if (error instanceof ProviderError) {
        return jsonResponse({
          error: "Cloudflare R2 upload permission could not be verified.",
          status: error.status,
          details: error.details,
          requiredPermission: error.permission,
        }, error.status);
      }
      return jsonResponse({ error: "R2 bucket upload permission যাচাই করা যায়নি।" }, 502);
    }
    const safeExtension = /^[a-z0-9]{1,8}$/.test(extension) ? extension : "mp4";
    const safeBaseName = fileName.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "video";
    const objectKey = `videos/${Date.now()}-${crypto.randomUUID()}-${safeBaseName}.${safeExtension}`;
    try {
      const r2 = getS3Client();
      const uploadUrl = new URL(getR2ObjectUrl(accountId, bucketName, objectKey));
      uploadUrl.searchParams.set("X-Amz-Expires", "900");
      const signedRequest = await r2.sign(new Request(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType || "application/octet-stream" } }), { aws: { signQuery: true } });
      return jsonResponse({ uploadUrl: signedRequest.url, key: objectKey, contentType: contentType || "application/octet-stream", expiresIn: 900 });
    } catch (error) {
      console.error("Cloudflare R2 upload signing failed:", error instanceof Error ? error.message : "Unknown error");
      return jsonResponse({ error: "ভিডিও আপলোডের নিরাপদ লিংক তৈরি করা যায়নি।" }, 502);
    }
  }

  if (body.action === "download") {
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

  if (body.action === "configure-cors") {
    if (body.confirm !== true) return jsonResponse({ error: "আপলোড চালু করার আগে নিশ্চিত করুন।" }, 400);
    const origin = request.headers.get("Origin") ?? "";
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      return jsonResponse({ error: "এই ঠিকানা থেকে আপলোড চালু করা যাচ্ছে না।" }, 400);
    }
    const allowedHost = parsedOrigin.hostname === "oitijjo-play.lovable.app" ||
      parsedOrigin.hostname.endsWith(".lovable.app") ||
      parsedOrigin.hostname.endsWith(".lovableproject.com") ||
      (parsedOrigin.hostname === "localhost" && parsedOrigin.port === "8080");
    if ((parsedOrigin.protocol !== "https:" && parsedOrigin.hostname !== "localhost") || !allowedHost) {
      return jsonResponse({ error: "এই সাইটের জন্য ব্রাউজার আপলোড চালু করা যাচ্ছে না।" }, 400);
    }
    try {
      const rules = await getCloudflareCorsRules(accountId, bucketName);
      const alreadyAllowsUploads = allowsR2Upload(rules, origin);
      if (!alreadyAllowsUploads) {
        await updateCloudflareCorsRules(accountId, bucketName, appendR2UploadOrigin(rules, origin));
      }
      return jsonResponse({ configured: true, alreadyConfigured: alreadyAllowsUploads });
    } catch (error) {
      console.error("Cloudflare R2 CORS update failed:", error instanceof Error ? error.message : "Unknown error");
      if (error instanceof ProviderError) {
        return jsonResponse({
          error: "Cloudflare R2 upload permission could not be changed.",
          status: error.status,
          requiredPermission: error.permission,
          details: error.details,
        }, error.status);
      }
      return jsonResponse({ error: error instanceof Error ? error.message : "R2 bucket-এর আপলোড সেটিংস বদলানো যায়নি।" }, 502);
    }
  }

  if (body.action !== "overview") return jsonResponse({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 400);

  try {
    let r2: AwsClient;
    try {
      r2 = getS3Client();
    } catch (error) {
      return jsonResponse({ error: error instanceof Error ? error.message : "R2 S3 access key পাওয়া যাচ্ছে না।" }, 500);
    }

    const [metricsResult, videosResult, corsResult] = await Promise.allSettled([
      getR2Metrics(accountId, bucketName),
      listVideoObjects(r2, accountId, bucketName),
      getCloudflareCorsRules(accountId, bucketName),
    ]);
    const metrics = metricsResult.status === "fulfilled" ? metricsResult.value?.max ?? null : null;
    const videoObjects = videosResult.status === "fulfilled" ? videosResult.value : [];
    const currentOrigin = request.headers.get("Origin") ?? "";
    const corsRules = corsResult.status === "fulfilled" ? corsResult.value : [];
    const uploadAllowed = allowsR2Upload(corsRules, currentOrigin);
    const metricsError = metricsResult.status === "rejected" ? metricsResult.reason : null;
    const filesError = videosResult.status === "rejected" ? videosResult.reason : null;
    const corsError = corsResult.status === "rejected" ? corsResult.reason : null;

    return jsonResponse({
      bucketUsageBytes: metrics ? safeInteger(metrics.payloadSize) : null,
      bucketObjectCount: metrics ? safeInteger(metrics.objectCount) : null,
      pendingMultipartUploads: metrics ? safeInteger(metrics.uploadCount) : null,
      metricsDate: metricsResult.status === "fulfilled" ? metricsResult.value?.dimensions?.datetime ?? null : null,
      bucket: { name: bucketName, location: null, createdAt: null },
      videos: videoObjects,
      uploadAllowed,
      lastCheckedAt: new Date().toISOString(),
      note: "Cloudflare-এর R2 storage metrics সাম্প্রতিক আপলোডের পর আপডেট হতে কিছুটা সময় নিতে পারে।",
      ...(metricsError instanceof ProviderError ? {
        metricsError: {
          status: metricsError.status,
          details: metricsError.details,
          requiredPermission: metricsError.permission,
        },
      } : metricsError ? { metricsError: { details: "R2 storage metrics এখন পড়া যায়নি।" } } : {}),
      ...(filesError instanceof ProviderError ? {
        filesError: {
          status: filesError.status,
          details: filesError.details,
          requiredPermission: filesError.permission,
        },
      } : filesError ? { filesError: { details: "R2-তে রাখা ভিডিওর তালিকা পড়া যায়নি।" } } : {}),
      ...(corsError instanceof ProviderError ? { corsError: { status: corsError.status, details: corsError.details, requiredPermission: corsError.permission } } : corsError ? { corsError: { details: "R2 bucket-এর আপলোড সেটিংস পড়া যায়নি।" } } : {}),
    });
  } catch (error) {
    console.error("Cloudflare R2 overview failed:", error instanceof Error ? error.message : "Unknown error");
    return jsonResponse({ error: "Cloudflare R2 থেকে তথ্য পাওয়া যায়নি।" }, 502);
  }
});