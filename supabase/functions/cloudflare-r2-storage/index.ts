import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/cloudflare/client/v4";
const MAX_UPLOAD_BYTES = 5 * 1024 ** 3;
const PAGE_SIZE = 50;
const ALLOWED_VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "mkv", "avi"]);
const corsHeaders = {
  ...supabaseCorsHeaders,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

const encodeXmlCorsRules = (xml: string, newOrigin: string) => {
  const rules = [...xml.matchAll(/<CORSRule>([\s\S]*?)<\/CORSRule>/gi)].map((match) => {
    const rule = match[1] ?? "";
    const valuesFor = (tag: string) => [...rule.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "gi"))]
      .map((value) => value[1]?.trim() ?? "")
      .filter(Boolean);
    const origins = valuesFor("AllowedOrigin");
    const methods = valuesFor("AllowedMethod");
    const headers = valuesFor("AllowedHeader");
    const exposeHeaders = valuesFor("ExposeHeader");
    const maxAge = Number(valuesFor("MaxAgeSeconds")[0] ?? "0");
    const optional = (values: string[], tag: string) => values.map((value) => `<${tag}>${value}</${tag}>`).join("");
    return `<CORSRule>${optional(origins, "AllowedOrigin")}${optional(methods, "AllowedMethod")}${optional(headers, "AllowedHeader")}${optional(exposeHeaders, "ExposeHeader")}${maxAge > 0 ? `<MaxAgeSeconds>${maxAge}</MaxAgeSeconds>` : ""}</CORSRule>`;
  }).join("");
  const addedRule = `<CORSRule><AllowedOrigin>${escapeXml(newOrigin)}</AllowedOrigin><AllowedMethod>PUT</AllowedMethod><AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader><ExposeHeader>ETag</ExposeHeader><MaxAgeSeconds>3600</MaxAgeSeconds></CORSRule>`;
  return `<?xml version="1.0" encoding="UTF-8"?><CORSConfiguration>${rules}${addedRule}</CORSConfiguration>`;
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
    if (!fileName || fileName.length > 255 || (!contentType.startsWith("video/") && !ALLOWED_VIDEO_EXTENSIONS.has(extension))) {
      return jsonResponse({ error: "শুধু ভিডিও ফাইল আপলোড করা যাবে।" }, 400);
    }
    if (size <= 0) return jsonResponse({ error: "খালি ভিডিও আপলোড করা যাবে না।" }, 400);
    if (size > MAX_UPLOAD_BYTES) return jsonResponse({ error: "একটি ভিডিও ফাইল সর্বোচ্চ 5 GiB হতে পারে।" }, 413);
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
      const r2 = getS3Client();
      const currentXml = await getBucketCorsXml(r2, accountId, bucketName);
      const rules = getCorsRules(currentXml);
      const alreadyAllowsUploads = rules.some((rule) => rule.origins.includes(origin) && rule.methods.includes("PUT"));
      if (!alreadyAllowsUploads) {
        const mergedXml = encodeXmlCorsRules(currentXml, origin);
        const response = await r2.fetch(`${getR2ObjectUrl(accountId, bucketName)}?cors`, {
          method: "PUT",
          headers: { "Content-Type": "application/xml" },
          body: mergedXml,
        });
        const resultText = await response.text();
        if (!response.ok) throw new Error(`R2 bucket CORS update failed [${response.status}]: ${resultText}`);
      }
      return jsonResponse({ configured: true, alreadyConfigured: alreadyAllowsUploads });
    } catch (error) {
      console.error("Cloudflare R2 CORS update failed:", error instanceof Error ? error.message : "Unknown error");
      return jsonResponse({ error: "R2 bucket-এর ব্রাউজার আপলোড সেটিংস বদলানো যায়নি। R2 S3 key-এর CORS লেখার অনুমতি যাচাই করুন।" }, 502);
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
      getBucketCorsXml(r2, accountId, bucketName),
    ]);
    const metrics = metricsResult.status === "fulfilled" ? metricsResult.value?.max ?? null : null;
    const videoObjects = videosResult.status === "fulfilled" ? videosResult.value : [];
    const currentOrigin = request.headers.get("Origin") ?? "";
    const corsXml = corsResult.status === "fulfilled" ? corsResult.value : "";
    const uploadAllowed = getCorsRules(corsXml).some((rule) => rule.origins.includes(currentOrigin) && rule.methods.includes("PUT"));
    const metricsError = metricsResult.status === "rejected" ? metricsResult.reason : null;
    const filesError = videosResult.status === "rejected" ? videosResult.reason : null;
    const corsError = corsResult.status === "rejected" ? corsResult.reason : null;

    return jsonResponse({
      accountUsageBytes: metrics ? safeInteger(metrics.payloadSize) : null,
      accountObjectCount: metrics ? safeInteger(metrics.objectCount) : null,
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
      ...(corsError ? { corsError: { details: "R2 bucket-এর আপলোড সেটিংস পড়া যায়নি।" } } : {}),
    });
  } catch (error) {
    console.error("Cloudflare R2 overview failed:", error instanceof Error ? error.message : "Unknown error");
    return jsonResponse({ error: "Cloudflare R2 থেকে তথ্য পাওয়া যায়নি।" }, 502);
  }
});