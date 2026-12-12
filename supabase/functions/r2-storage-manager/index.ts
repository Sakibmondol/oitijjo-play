import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { allowsR2Upload, appendR2UploadOrigin, isMissingR2CorsConfig, type R2CorsRule } from "../_shared/r2-cors.ts";
import { getCloudflareApiKeyEnvName, listCloudflareConnectionSlots, readCloudflareApiKey } from "../_shared/cloudflare-connector.ts";
import { createMultipartInitiationUrl, getExistingVideoContentType, normalizeMovieGenre, validateExistingMovieInput } from "./r2-catalog.ts";

const ENCRYPTION_KEY_NAME = "R2_CREDENTIALS_ENCRYPTION_KEY";
const CLOUDFLARE_API_BASE = "https://connector-gateway.lovable.dev/cloudflare/client/v4";
type DbClient = SupabaseClient<any>;

const MAX_SINGLE_UPLOAD = 5 * 1024 ** 3;
const DEFAULT_PART_SIZE = 64 * 1024 ** 2;
const MIN_PART_SIZE = 5 * 1024 ** 2;
const MAX_PART_SIZE = 512 * 1024 ** 2;
const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "mkv", "avi"]);
const corsHeaders = {
  ...supabaseCorsHeaders,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Connection = {
  id: string;
  storage_name: string;
  account_id: string;
  bucket_name: string;
  endpoint_url: string;
  is_enabled: boolean;
  priority: number;
  connection_status: string;
  last_tested_at: string | null;
  usage_bytes: number | null;
  object_count: number | null;
  usage_checked_at: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};
type Credentials = { accessKeyId: string; secretAccessKey: string; cloudflareSlot: number; cloudflareApiToken?: string };
const CLOUDFLARE_DIRECT_API_BASE = "https://api.cloudflare.com/client/v4";
type R2Context = Connection & { credentials: Credentials };
type Part = { partNumber: number; etag: string; size: number };
type MovieRow = {
  id: string; title: string; description: string; poster_url: string;
  storage_connection_id: string; bucket_name: string; object_key: string;
  file_size: number; file_type: string; upload_status: string; is_premium: boolean;
  genre: string | null;
  uploaded_at: string; created_at: string; updated_at: string;
};
type HistoryRow = {
  id: string; session_id: string | null; storage_connection_id: string; movie_id: string | null;
  status: string; error_message: string | null; file_size: number; started_at: string;
  completed_at: string | null; created_at: string;
};

const TRANSITIONS: Record<string, Set<string>> = {
  uploading: new Set(["uploading", "paused", "failed", "completed", "cancelled"]),
  paused: new Set(["uploading", "failed", "cancelled"]),
  failed: new Set(["uploading", "failed", "cancelled"]),
  completed: new Set(),
  cancelled: new Set(),
};

class HttpError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const json = (data: Record<string, unknown>, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, label: string, max = 255) => {
  if (typeof value !== "string") throw new HttpError(`${label} is required.`);
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw new HttpError(`${label} is invalid.`);
  return trimmed;
};
const safeInteger = (value: unknown, label: string, minimum = 0) => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) throw new HttpError(`${label} is invalid.`);
  return value;
};
const decodeBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
const encodeBase64 = (value: Uint8Array) => btoa(String.fromCharCode(...value));

async function encryptCredentials(credentials: Credentials) {
  const rawKey = Deno.env.get(ENCRYPTION_KEY_NAME);
  if (!rawKey) throw new Error("R2 credential encryption is not configured.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawKey));
  const key = await crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(credentials)));
  return `v1:${encodeBase64(iv)}:${encodeBase64(new Uint8Array(encrypted))}`;
}

async function decryptCredentials(payload: string): Promise<Credentials> {
  const rawKey = Deno.env.get(ENCRYPTION_KEY_NAME);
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
  const cloudflareSlot = parsed.cloudflareSlot === undefined ? 0 : parsed.cloudflareSlot;
  if (typeof cloudflareSlot !== "number" || !Number.isSafeInteger(cloudflareSlot) || cloudflareSlot < 0) {
    throw new Error("Stored Cloudflare connector selection has an invalid format.");
  }
  const cloudflareApiToken = typeof parsed.cloudflareApiToken === "string" && parsed.cloudflareApiToken ? parsed.cloudflareApiToken : undefined;
  return { accessKeyId: parsed.accessKeyId, secretAccessKey: parsed.secretAccessKey, cloudflareSlot, ...(cloudflareApiToken ? { cloudflareApiToken } : {}) };
}

function getCloudflareApiKey(slot: number) {
  const apiKey = readCloudflareApiKey(slot, (name) => Deno.env.get(name) ?? undefined);
  if (!apiKey) throw new HttpError(`এই storage-এর Cloudflare secure connection ${slot + 1} পাওয়া যায়নি। আগে ওই account যুক্ত করে আবার চেষ্টা করুন।`, 409);
  return apiKey;
}

function getLegacyR2Configuration() {
  const accountId = Deno.env.get("CLOUDFLARE_R2_ACCOUNT_ID")?.trim() ?? "";
  const bucketName = Deno.env.get("CLOUDFLARE_R2_BUCKET")?.trim() ?? "";
  const accessKeyId = Deno.env.get("CLOUDFLARE_R2_ACCESS_KEY_ID")?.trim() ?? "";
  const secretAccessKey = Deno.env.get("CLOUDFLARE_R2_SECRET_ACCESS_KEY")?.trim() ?? "";
  if (!accountId || !bucketName || !accessKeyId || !secretAccessKey) return null;
  if (!/^[a-f0-9]{32}$/i.test(accountId)) throw new HttpError("পুরোনো R2 Account ID-এর সেটিংস সঠিক নয়।", 400);
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucketName)) throw new HttpError("পুরোনো R2 bucket-এর সেটিংস সঠিক নয়।", 400);
  return { accountId, bucketName, accessKeyId, secretAccessKey, endpointUrl: `https://${accountId}.r2.cloudflarestorage.com` };
}

const objectUrl = (connection: Pick<Connection, "endpoint_url" | "bucket_name">, key?: string) => {
  const base = `${connection.endpoint_url.replace(/\/$/, "")}/${encodeURIComponent(connection.bucket_name)}`;
  return key ? `${base}/${key.split("/").map(encodeURIComponent).join("/")}` : base;
};
const clientFor = (connection: R2Context) => new AwsClient({
  accessKeyId: connection.credentials.accessKeyId,
  secretAccessKey: connection.credentials.secretAccessKey,
  service: "s3",
  region: "auto",
});
const xmlValue = (xml: string, tag: string) => {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`<${escapedTag}>([\\s\\S]*?)<\\/${escapedTag}>`, "i").exec(xml)?.[1]
    ?.replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").trim() ?? "";
};
const escapeXml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

async function requireAdmin(request: Request) {
  const authHeader = request.headers.get("Authorization") ?? "";
  const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!accessToken) throw new HttpError("অ্যাডমিন হিসেবে প্রবেশ করুন।", 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !serviceRoleKey) throw new HttpError("অ্যাডমিন যাচাই করা যাচ্ছে না।", 500);
  const client = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error } = await client.auth.getUser(accessToken);
  if (error || !user) throw new HttpError("আপনার সেশনটি মেয়াদোত্তীর্ণ। আবার প্রবেশ করুন।", 401);
  const { data: role, error: roleError } = await client.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !role) throw new HttpError("শুধু অ্যাডমিন এই সুবিধা ব্যবহার করতে পারবেন।", 403);
  const serverClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { client, serverClient, user };
}

async function getConnection(client: DbClient, id: string, includeDisabled = false, serverClient = client): Promise<R2Context> {
  const { data, error } = await client.from("r2_storage_connections")
    .select("id,storage_name,account_id,bucket_name,endpoint_url,is_enabled,priority,connection_status,last_tested_at,usage_bytes,object_count,usage_checked_at,created_at,updated_at,archived_at")
    .eq("id", id).is("archived_at", null).maybeSingle();
  if (error || !data) throw new HttpError("Storage connection পাওয়া যায়নি।", 404);
  const connection = data as Connection;
  if (!includeDisabled && !connection.is_enabled) throw new HttpError("এই storage বন্ধ আছে।", 409);
  const { data: runtime, error: runtimeError } = await serverClient.rpc("r2_get_connection_runtime_server", { _id: id });
  if (runtimeError || !runtime?.length) throw new HttpError("Storage credentials পাওয়া যায়নি।", 404);
  return { ...connection, credentials: await decryptCredentials(runtime[0].encrypted_credentials) };
}

async function getRuntimeContext(client: DbClient, connectionId: string, serverClient = client): Promise<R2Context> {
  return getConnection(client, connectionId, true, serverClient);
}

async function updateStatus(serverClient: DbClient, connection: R2Context, status: "healthy" | "unhealthy", usageBytes?: number, objectCount?: number) {
  const { error } = await serverClient.rpc("r2_update_connection_status_server", {
    _id: connection.id,
    _status: status,
    _usage_bytes: usageBytes ?? null,
    _object_count: objectCount ?? null,
    _checked_at: new Date().toISOString(),
  });
  if (error) console.error("R2 connection status could not be updated:", error.message);
}

async function updateHistoryForSession(
  client: DbClient,
  sessionId: string,
  update: { status: string; error_message?: string | null; completed_at?: string | null; movie_id?: string | null },
) {
  const { error } = await client.from("r2_upload_history").update(update).eq("session_id", sessionId);
  if (error) throw new HttpError(`Upload history could not be updated: ${error.message}`, 500);
}

async function updateSessionStatus(
  serverClient: DbClient,
  sessionId: string,
  update: Record<string, unknown>,
  allowedCurrentStatuses: string[],
) {
  const { data: session, error: loadError } = await serverClient.from("r2_upload_sessions")
    .select("id,storage_connection_id,upload_status")
    .eq("id", sessionId).maybeSingle();
  if (loadError || !session) throw new HttpError("Upload session not found.", 404);
  if (!allowedCurrentStatuses.includes(session.upload_status)) throw new HttpError("Upload session is already closed or no longer writable.", 409);
  const { data, error } = await serverClient.from("r2_upload_sessions")
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("storage_connection_id", session.storage_connection_id)
    .eq("upload_status", session.upload_status)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new HttpError(error?.message || "Upload session changed; refresh before retrying.", 409);
  return session;
}

function startConnectionTest(client: DbClient, serverClient: DbClient, id: string) {
  return getRuntimeContext(client, id, serverClient).then(async (connection) => {
    const [listResult, metricsResult] = await Promise.allSettled([
      listObjects(connection, "videos/", 1000),
      getCloudflareR2Metrics(connection),
    ]);
    if (listResult.status === "rejected") throw listResult.reason;
    const listed = listResult.value;
    const metrics = metricsResult.status === "fulfilled" ? metricsResult.value : null;
    const exactListedBytes = !listed.isTruncated ? listed.files.reduce((total, file) => total + file.size, 0) : undefined;
    const exactListedCount = !listed.isTruncated ? listed.files.length : undefined;
    const usage = metrics?.payloadSize ?? exactListedBytes;
    const count = metrics?.objectCount ?? exactListedCount;
    await updateStatus(serverClient, connection, "healthy", usage, count);
    return {
      healthy: true,
      storageId: id,
      bucketUsageBytes: usage ?? null,
      objectCount: count ?? null,
      metricsDate: metrics?.datetime ?? null,
      metricsError: metricsResult.status === "rejected" ? { details: metricsResult.reason instanceof Error ? metricsResult.reason.message : "Cloudflare metrics were unavailable." } : undefined,
      checkedAt: new Date().toISOString(),
    };
  }).catch(async (error) => {
    const safeError = error instanceof Error ? error.message.slice(0, 1000) : "Connection test failed";
    const { data: statusRow } = await client.from("r2_storage_connections").select("id,storage_name,account_id,bucket_name,endpoint_url,is_enabled,priority,connection_status,last_tested_at,usage_bytes,object_count,usage_checked_at,created_at,updated_at,archived_at").eq("id", id).is("archived_at", null).maybeSingle();
    if (statusRow) {
      const { data: runtime } = await serverClient.rpc("r2_get_connection_runtime_server", { _id: id });
      const raw = runtime?.[0];
      if (raw) {
        const connection = { ...statusRow, credentials: await decryptCredentials(raw.encrypted_credentials) } as R2Context;
        await updateStatus(serverClient, connection, "unhealthy");
      }
    }
    throw new HttpError(`Storage connection test failed: ${safeError}`, error instanceof HttpError ? error.status : 502);
  });
}

async function listObjects(connection: R2Context, prefix = "videos/", maxKeys = 50) {
  const url = new URL(objectUrl(connection));
  url.searchParams.set("list-type", "2");
  url.searchParams.set("max-keys", String(Math.min(Math.max(maxKeys, 1), 1000)));
  url.searchParams.set("prefix", prefix);
  const response = await clientFor(connection).fetch(url.toString());
  const xml = await response.text();
  if (!response.ok) throw new HttpError(`R2 file list failed [${response.status}]: ${xml}`, response.status);
  const contents = [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/gi)].map((match) => {
    const item = match[1] ?? "";
    return {
      key: xmlValue(item, "Key"),
      size: Number(xmlValue(item, "Size")) || 0,
      lastModified: xmlValue(item, "LastModified") || null,
      etag: xmlValue(item, "ETag").replace(/^"|"$/g, "") || null,
    };
  }).filter((item) => item.key);
  const nextToken = xmlValue(xml, "NextContinuationToken");
  return { files: contents, nextToken: nextToken || null, isTruncated: /<IsTruncated>true<\/IsTruncated>/i.test(xml) };
}

async function assertBucketAllowsBrowserUpload(connection: R2Context, origin: string) {
  if (!origin) throw new HttpError("Browser upload-এর site origin পাওয়া যায়নি।", 403);
  const rules = await getCloudflareCorsRules(connection);
  if (allowsR2Upload(rules, origin)) return;
  throw new HttpError("এই সাইটের জন্য নির্বাচিত R2 bucket-এ browser upload permission চালু নেই।", 403);
}

type R2Metrics = { payloadSize: number; objectCount: number; datetime: string | null };

async function getCloudflareR2Metrics(connection: R2Context): Promise<R2Metrics | null> {
  const query = `query R2StorageOverview($accountTag: String!, $since: Time!, $until: Time!, $bucketName: String!) {
    viewer { accounts(filter: { accountTag: $accountTag }) {
      r2StorageAdaptiveGroups(limit: 1, filter: { datetime_geq: $since, datetime_leq: $until, bucketName: $bucketName }, orderBy: [datetime_DESC]) {
        max { payloadSize objectCount }
        dimensions { datetime }
      }
    } }
  }`;
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const response = await cloudflareGatewayFetch(connection, `${CLOUDFLARE_API_BASE}/graphql`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      variables: {
        accountTag: connection.account_id,
        since: thirtyDaysAgo.toISOString(),
        until: now.toISOString(),
        bucketName: connection.bucket_name,
      },
    }),
  });
  if (!response) throw new HttpError("Cloudflare R2 মেট্রিক্স পড়ার সংযোগ পাওয়া যায়নি।", 502);
  const raw = await response.text();
  let envelope: {
    errors?: Array<{ message?: string }>;
    data?: { viewer?: { accounts?: Array<{ r2StorageAdaptiveGroups?: Array<{ max?: { payloadSize?: number; objectCount?: number }; dimensions?: { datetime?: string } }> }> } };
  } | null = null;
  try { envelope = JSON.parse(raw); } catch { envelope = null; }
  const errorMessage = envelope?.errors?.map((error) => error.message).filter(Boolean).join("; ");
  if (!response.ok || errorMessage || !envelope) {
    throw new HttpError(`Cloudflare R2 metrics failed [${response.status || 502}]: ${errorMessage || raw || "No metrics returned."} (required permission: Analytics Read)`, response.status || 502);
  }
  const row = envelope.data?.viewer?.accounts?.[0]?.r2StorageAdaptiveGroups?.[0];
  if (!row?.max) return null;
  return {
    payloadSize: safeInteger(row.max.payloadSize, "R2 payload size"),
    objectCount: safeInteger(row.max.objectCount, "R2 object count"),
    datetime: row.dimensions?.datetime ?? null,
  };
}

async function cloudflareGatewayFetch(connection: R2Context, url: string, init: RequestInit): Promise<Response | null> {
  // A token saved on this storage (encrypted) is used directly and takes priority over linked connections.
  if (connection.credentials.cloudflareApiToken) {
    const directUrl = url.replace(CLOUDFLARE_API_BASE, CLOUDFLARE_DIRECT_API_BASE);
    return fetch(directUrl, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${connection.credentials.cloudflareApiToken}` } });
  }
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!lovableApiKey) return null;
  const readEnv = (name: string) => Deno.env.get(name) ?? undefined;
  const preferred = connection.credentials.cloudflareSlot;
  const slots = [preferred, ...listCloudflareConnectionSlots(readEnv).filter((slot) => slot !== preferred)];
  let last: Response | null = null;
  for (const slot of slots) {
    const key = getCloudflareApiKey(slot);
    if (!key) continue;
    const response = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${lovableApiKey}`, "X-Connection-Api-Key": key } });
    // Wrong account for this token: try the next linked Cloudflare account.
    if (response.status === 401 || response.status === 403) { last = response; continue; }
    return response;
  }
  return last;
}

async function cloudflareCorsRequest(connection: R2Context, method: "GET" | "PUT", rules?: R2CorsRule[]) {
  const response = await cloudflareGatewayFetch(connection, `${CLOUDFLARE_API_BASE}/accounts/${encodeURIComponent(connection.account_id)}/r2/buckets/${encodeURIComponent(connection.bucket_name)}/cors`, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(method === "PUT" ? { body: JSON.stringify({ rules }) } : {}),
  });
  if (!response) throw new HttpError("Cloudflare R2 bucket permission যাচাই করা যাচ্ছে না।", 502);
  const raw = await response.text();
  let envelope: { success?: boolean; errors?: Array<{ code?: number; message?: string }>; result?: { rules?: R2CorsRule[] } } | null = null;
  try { envelope = JSON.parse(raw); } catch { envelope = null; }
  const providerError = envelope?.errors?.map((error) => error.message).filter(Boolean).join("; ");
  if (method === "GET" && isMissingR2CorsConfig(response.status, envelope?.errors)) return [];
  if (!response.ok || !envelope?.success) {
    const status = response.status || 502;
    throw new HttpError(`Cloudflare R2 bucket CORS request failed [${status}]: ${providerError || raw || "No provider details returned."} (required permission: Workers R2 Storage ${method === "GET" ? "Read" : "Edit"})`, status);
  }
  if (method === "GET") return Array.isArray(envelope.result?.rules) ? envelope.result.rules : [];
  return [];
}

async function getCloudflareCorsRules(connection: R2Context): Promise<R2CorsRule[]> {
  return cloudflareCorsRequest(connection, "GET");
}

function validateAllowedOrigin(origin: string) {
  let parsed: URL;
  try { parsed = new URL(origin); } catch { throw new HttpError("Browser upload-এর site origin বৈধ নয়।", 400); }
  const hostnameAllowed = parsed.hostname === "oitijjo-play.lovable.app"
    || parsed.hostname === "localhost"
    || parsed.hostname.endsWith(".lovable.app")
    || parsed.hostname.endsWith(".lovableproject.com");
  if ((parsed.protocol !== "https:" && parsed.hostname !== "localhost") || !hostnameAllowed || parsed.username || parsed.password) {
    throw new HttpError("এই সাইটের জন্য browser upload চালু করা যাবে না।", 400);
  }
  return parsed.origin;
}

async function startMultipart(client: DbClient, userId: string, connection: R2Context, body: Record<string, unknown>) {
  const fileName = text(body.fileName, "File name", 255);
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!VIDEO_EXTENSIONS.has(extension)) throw new HttpError("শুধু ভিডিও ফাইল আপলোড করা যাবে।");
  const fileSize = safeInteger(body.fileSize, "File size", 1);
  if (fileSize > MAX_SINGLE_UPLOAD) throw new HttpError("একটি ভিডিও সর্বোচ্চ 5 GiB হতে পারে।", 413);
  const contentType = typeof body.contentType === "string" ? body.contentType.split(";")[0]?.trim().slice(0, 127) : "video/mp4";
  const movieTitle = text(body.title ?? fileName.replace(/\.[^.]*$/, ""), "Movie title", 255);
  const movieDescription = typeof body.description === "string" ? body.description.slice(0, 5000) : "";
  const posterUrl = typeof body.posterUrl === "string" ? body.posterUrl.slice(0, 2048) : "";
  if (posterUrl) {
    let parsedPoster: URL;
    try { parsedPoster = new URL(posterUrl); } catch { throw new HttpError("Poster URL must be a valid HTTPS URL."); }
    if (parsedPoster.protocol !== "https:" || parsedPoster.username || parsedPoster.password) throw new HttpError("Poster URL must use HTTPS.");
  }
  const isPremium = body.isPremium === true;
  const movieGenre = normalizeMovieGenre(body.genre);
  const fileLastModified = body.fileLastModified === undefined ? 0 : safeInteger(body.fileLastModified, "File modification date");
  const requestedChunkSize = typeof body.chunkSize === "number" ? safeInteger(body.chunkSize, "Chunk size", MIN_PART_SIZE) : DEFAULT_PART_SIZE;
  const chunkSize = Math.min(Math.max(requestedChunkSize, MIN_PART_SIZE), MAX_PART_SIZE);
  const safeExtension = /^[a-z0-9]{1,8}$/.test(extension) ? extension : "mp4";
  const baseName = fileName.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "movie";
  const key = `videos/${Date.now()}-${crypto.randomUUID()}-${baseName}.${safeExtension}`;
  const signedClient = clientFor(connection);
  const initiateUrl = createMultipartInitiationUrl(objectUrl(connection, key));
  const initiateResponse = await signedClient.fetch(initiateUrl.toString(), { method: "POST", headers: { "Content-Type": contentType || "application/octet-stream" } });
  const initiateXml = await initiateResponse.text();
  if (!initiateResponse.ok) throw new HttpError(`Multipart upload could not start [${initiateResponse.status}]: ${initiateXml}`, initiateResponse.status);
  const uploadId = xmlValue(initiateXml, "UploadId");
  if (!uploadId) throw new HttpError("R2 did not return a multipart upload ID.", 502);
  const { data: session, error } = await client.from("r2_upload_sessions").insert({
    storage_connection_id: connection.id,
    multipart_upload_id: uploadId,
    object_key: key,
    file_name: fileName,
    content_type: contentType || "application/octet-stream",
    file_size: fileSize,
    file_last_modified: fileLastModified,
    chunk_size: chunkSize,
    upload_status: "uploading",
    uploaded_parts: [],
    user_id: userId,
    movie_title: movieTitle,
    movie_description: movieDescription,
    poster_url: posterUrl,
    is_premium: isPremium,
    movie_genre: movieGenre,
  }).select("id").single();
  if (error || !session) {
    const abort = new URL(objectUrl(connection, key));
    abort.searchParams.set("uploadId", uploadId);
    await signedClient.fetch(abort.toString(), { method: "DELETE" }).catch(() => undefined);
    throw new HttpError("Upload session could not be saved.", 500);
  }
  const { data: history, error: historyError } = await client.from("r2_upload_history").insert({
    storage_connection_id: connection.id, session_id: session.id, file_size: fileSize, status: "uploading",
  }).select("id").single();
  if (historyError || !history) {
    const abort = new URL(objectUrl(connection, key));
    abort.searchParams.set("uploadId", uploadId);
    await signedClient.fetch(abort.toString(), { method: "DELETE" }).catch(() => undefined);
    await client.from("r2_upload_sessions").update({ upload_status: "failed", last_error: "Upload history could not be saved" }).eq("id", session.id);
    throw new HttpError("Upload history could not be saved; the multipart upload was stopped.", 500);
  }
  const totalParts = Math.ceil(fileSize / chunkSize);
  const partUrls: Array<{ partNumber: number; start: number; end: number; url: string }> = [];
  for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
    const start = (partNumber - 1) * chunkSize;
    const end = Math.min(start + chunkSize, fileSize);
    const signedUrl = new URL(objectUrl(connection, key));
    signedUrl.searchParams.set("partNumber", String(partNumber));
    signedUrl.searchParams.set("uploadId", uploadId);
    signedUrl.searchParams.set("X-Amz-Expires", "3600");
    const signed = await signedClient.sign(new Request(signedUrl, { method: "PUT", headers: { "Content-Type": contentType || "application/octet-stream" } }), { aws: { signQuery: true } });
    partUrls.push({ partNumber, start, end, url: signed.url });
  }
  return { sessionId: session.id, historyId: history.id, uploadId, key, fileName, fileSize, chunkSize, partUrls };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);
  let client: DbClient;
  let serverClient: DbClient;
  let userId = "";
  try {
    ({ client, serverClient, user: { id: userId } } = await requireAdmin(request));
    let body: unknown;
    try { body = await request.json(); } catch { throw new HttpError("অনুরোধের তথ্য পড়া যায়নি।"); }
    if (!isRecord(body)) throw new HttpError("অনুরোধের তথ্য সঠিক নয়।");
    const action = text(body.action, "Action", 64);

    if (action === "list-connections") {
      const { data, error } = await client.from("r2_storage_connections")
        .select("id,storage_name,account_id,bucket_name,endpoint_url,is_enabled,priority,connection_status,last_tested_at,usage_bytes,object_count,usage_checked_at,created_at,updated_at,archived_at")
        .order("priority", { ascending: false }).order("created_at", { ascending: true });
      if (error) throw error;
      const legacy = getLegacyR2Configuration();
      const connections = await Promise.all((data ?? []).filter((entry) => !entry.archived_at).map(async (entry) => {
        const { data: runtime, error: runtimeError } = await serverClient.rpc("r2_get_connection_runtime_server", { _id: entry.id });
        const encrypted = runtime?.[0]?.encrypted_credentials;
        if (runtimeError || !encrypted) throw new HttpError("Storage configuration পাওয়া যায়নি।", 500);
        const credentials = await decryptCredentials(encrypted);
        return { ...entry, cloudflareSlot: credentials.cloudflareSlot, hasCloudflareApiToken: Boolean(credentials.cloudflareApiToken), s3Configured: Boolean(Deno.env.get(ENCRYPTION_KEY_NAME)) };
      }));
      const cloudflareSlots = listCloudflareConnectionSlots((name) => Deno.env.get(name) ?? undefined);
      const { data: sessions, error: sessionsError } = await serverClient.from("r2_upload_sessions").select("id,storage_connection_id,movie_id,multipart_upload_id,object_key,file_name,content_type,file_size,file_last_modified,chunk_size,upload_status,uploaded_parts,last_error,created_at,updated_at,movie_title,movie_description,poster_url,is_premium").order("created_at", { ascending: false });
      if (sessionsError) throw sessionsError;
      const { data: history, error: historyError } = await serverClient.from("r2_upload_history").select("id,session_id,storage_connection_id,movie_id,status,error_message,file_size,started_at,completed_at,created_at").order("started_at", { ascending: false }).limit(200);
      if (historyError) throw historyError;
      const { data: movies, error: moviesError } = await serverClient.rpc("r2_list_movies_admin_server", { _connection_id: null });
      if (moviesError) throw moviesError;
      const legacyStorageAvailable = Boolean(legacy && !(data ?? []).some((entry) => entry.account_id === legacy.accountId && entry.bucket_name === legacy.bucketName));
      return json({ connections, cloudflareSlots, legacyStorageAvailable, sessions: sessions ?? [], history: history ?? [], movies: (movies ?? []) as MovieRow[] });
    }

    if (action === "import-legacy-connection") {
      const legacy = getLegacyR2Configuration();
      if (!legacy) throw new HttpError("পুরোনো R2-এর সম্পূর্ণ সেটিংস পাওয়া যায়নি।", 404);
      const { data: existing, error: lookupError } = await serverClient.from("r2_storage_connections")
        .select("id").eq("account_id", legacy.accountId).eq("bucket_name", legacy.bucketName).limit(1).maybeSingle();
      if (lookupError) throw new HttpError("আগের R2 সংযোগ যাচাই করা যায়নি।", 500);
      if (existing) return json({ id: existing.id, imported: false });
      const encrypted = await encryptCredentials({ accessKeyId: legacy.accessKeyId, secretAccessKey: legacy.secretAccessKey, cloudflareSlot: 0 });
      const { data: savedId, error: saveError } = await serverClient.rpc("r2_save_connection_server", {
        _id: null,
        _storage_name: `পুরোনো R2 · ${legacy.bucketName}`,
        _account_id: legacy.accountId,
        _bucket_name: legacy.bucketName,
        _endpoint_url: legacy.endpointUrl,
        _encrypted_credentials: encrypted,
        _is_enabled: true,
        _priority: 0,
      });
      if (saveError || !savedId) throw new HttpError(saveError?.message || "আগের R2 সংযোগ তালিকায় আনা যায়নি।", 500);
      return json({ id: savedId, imported: true });
    }

    if (action === "save-connection") {
      const id = typeof body.id === "string" && body.id ? body.id : null;
      const storageName = text(body.storageName, "Storage name");
      const accountId = text(body.accountId, "Account ID", 64);
      const bucketName = text(body.bucketName, "Bucket name", 63);
      const endpointUrl = text(body.endpointUrl, "S3 endpoint", 512);
      const endpoint = new URL(endpointUrl);
      if (endpoint.protocol !== "https:" || endpoint.pathname !== "/" || endpoint.search || endpoint.hash) throw new HttpError("S3 endpoint must be an HTTPS origin.");
      if (!/^[a-f0-9]{32}$/i.test(accountId)) throw new HttpError("Cloudflare Account ID format is invalid.");
      if (endpoint.hostname.toLowerCase() !== `${accountId.toLowerCase()}.r2.cloudflarestorage.com`) throw new HttpError("S3 endpoint অবশ্যই এই Account ID-এর Cloudflare R2 endpoint হতে হবে।");
      if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucketName)) throw new HttpError("R2 bucket name format is invalid.");
      const suppliedAccessKey = typeof body.accessKeyId === "string" ? body.accessKeyId.trim() : "";
      const suppliedSecretKey = typeof body.secretAccessKey === "string" ? body.secretAccessKey.trim() : "";
      if (Boolean(suppliedAccessKey) !== Boolean(suppliedSecretKey)) throw new HttpError("দুটি R2 key একসঙ্গে দিন, অথবা দুটিই ফাঁকা রাখুন।");
      const cloudflareSlot = body.cloudflareSlot === undefined ? 0 : safeInteger(body.cloudflareSlot, "Cloudflare connection slot");
      const suppliedApiToken = typeof body.cloudflareApiToken === "string" ? body.cloudflareApiToken.trim() : "";
      const clearApiToken = body.clearCloudflareApiToken === true;
      if (suppliedApiToken && !/^[A-Za-z0-9_-]{20,200}$/.test(suppliedApiToken)) throw new HttpError("Cloudflare API token-এর format ঠিক নেই।");
      if (suppliedApiToken) {
        const probe = await fetch(`${CLOUDFLARE_DIRECT_API_BASE}/accounts/${encodeURIComponent(accountId)}/r2/buckets/${encodeURIComponent(bucketName)}`, { headers: { Authorization: `Bearer ${suppliedApiToken}` } });
        if (!probe.ok) {
          const detail = await probe.text();
          throw new HttpError(`এই Cloudflare API token দিয়ে bucket খোলা যায়নি [${probe.status}]। Token-এ "Workers R2 Storage → Edit" অনুমতি ও সঠিক account আছে কিনা দেখুন। ${detail.slice(0, 300)}`, 400);
        }
      }
      const cloudflareEnvName = getCloudflareApiKeyEnvName(cloudflareSlot);
      const enabled = body.isEnabled === undefined ? true : body.isEnabled;
      if (typeof enabled !== "boolean") throw new HttpError("Enabled status is invalid.");
      const priority = body.priority === undefined ? 0 : safeInteger(body.priority, "Priority");
      let credentials: Credentials;
      if (suppliedAccessKey && suppliedSecretKey) {
        credentials = {
          accessKeyId: text(suppliedAccessKey, "Access Key ID", 255),
          secretAccessKey: text(suppliedSecretKey, "Secret Access Key", 512),
          cloudflareSlot,
        };
      } else {
        if (!id) throw new HttpError("নতুন storage যোগ করতে Access Key ID ও Secret Access Key লাগবে।");
        const { data: runtime, error: runtimeError } = await serverClient.rpc("r2_get_connection_runtime_server", { _id: id });
        if (runtimeError) throw new HttpError("আগের storage key পাওয়া যায়নি। নতুন key দিন।", 404);
        const encrypted = runtime?.[0]?.encrypted_credentials;
        if (!encrypted) throw new HttpError("আগের storage key পাওয়া যায়নি। নতুন key দিন।");
        credentials = { ...(await decryptCredentials(encrypted)), cloudflareSlot };
      }
      if (suppliedApiToken) credentials = { ...credentials, cloudflareApiToken: suppliedApiToken };
      else if (clearApiToken) { const { cloudflareApiToken: _removed, ...rest } = credentials; credentials = rest; }
      if (!credentials.cloudflareApiToken && (!cloudflareEnvName || !Deno.env.get(cloudflareEnvName))) {
        throw new HttpError("নির্বাচিত Cloudflare secure connection পাওয়া যায়নি। আগে account-টি যুক্ত করে তালিকা রিফ্রেশ করুন।", 409);
      }
      const encrypted = await encryptCredentials(credentials);
      const { data: savedId, error } = await serverClient.rpc("r2_save_connection_server", {
        _id: id,
        _storage_name: storageName,
        _account_id: accountId,
        _bucket_name: bucketName,
        _endpoint_url: endpoint.origin,
        _encrypted_credentials: encrypted,
        _is_enabled: enabled,
        _priority: priority,
      });
      if (error || !savedId) throw new HttpError(error?.message || "Storage connection save failed.", 500);
      return json({ id: savedId });
    }

    if (action === "set-enabled") {
      const id = text(body.connectionId, "Storage ID", 64);
      if (typeof body.enabled !== "boolean") throw new HttpError("Enabled status is invalid.");
      const { data, error } = await serverClient.rpc("r2_set_connection_enabled_server", { _id: id, _enabled: body.enabled });
      if (error || !data) throw new HttpError(error?.message || "Storage connection could not be updated.", 404);
      return json({ updated: true });
    }

    if (action === "archive-connection") {
      if (body.confirm !== true) throw new HttpError("Connection archive confirmation is required.");
      const id = text(body.connectionId, "Storage ID", 64);
      const { data, error } = await serverClient.rpc("r2_archive_connection_server", { _id: id });
      if (error || !data?.length) throw new HttpError(error?.message || "Connection archive failed.", 500);
      return json({ archived: data[0].archived, movieCount: data[0].movie_count });
    }

    if (action === "configure-cors") {
      if (body.confirm !== true) throw new HttpError("আপলোড চালু করার আগে নিশ্চিত করুন।");
      const connection = await getRuntimeContext(client, text(body.connectionId, "Storage ID", 64), serverClient);
      const origin = validateAllowedOrigin(request.headers.get("Origin") ?? "");
      const existingRules = await getCloudflareCorsRules(connection);
      const updatedRules = appendR2UploadOrigin(existingRules, origin);
      if (updatedRules !== existingRules) await cloudflareCorsRequest(connection, "PUT", updatedRules);
      return json({ configured: true, alreadyConfigured: updatedRules === existingRules });
    }

    if (action === "connection-nav") {
      const { data, error } = await client.from("r2_storage_connections")
        .select("id,storage_name,is_enabled,priority,connection_status,usage_bytes,object_count,archived_at")
        .order("priority", { ascending: false });
      if (error) throw error;
      return json({ connections: (data ?? []).filter((item) => !item.archived_at) });
    }

    if (action === "overview") {
      const connection = await getRuntimeContext(client, text(body.connectionId, "Storage ID", 64), serverClient);
      const listed = await listObjects(connection, "videos/", 1000);
      const latestFiles = listed.files.sort((a, b) => b.key.localeCompare(a.key)).slice(0, 50);
      const metricsResult = await Promise.allSettled([getCloudflareR2Metrics(connection)]);
      const metrics = metricsResult[0]?.status === "fulfilled" ? metricsResult[0].value : null;
      const usageBytes = metrics?.payloadSize ?? (!listed.isTruncated ? listed.files.reduce((sum, file) => sum + (Number.isFinite(file.size) ? file.size : 0), 0) : null);
      const objectCount = metrics?.objectCount ?? (!listed.isTruncated ? listed.files.length : null);
      await updateStatus(serverClient, connection, "healthy", usageBytes ?? undefined, objectCount ?? undefined);
      const origin = request.headers.get("Origin") ?? "";
      let corsError: { status?: number; details?: string } | undefined;
      let uploadAllowed = false;
      try {
        const rules = await getCloudflareCorsRules(connection);
        uploadAllowed = allowsR2Upload(rules, origin);
      } catch (error) {
        corsError = { status: error instanceof HttpError ? error.status : 502, details: error instanceof Error ? error.message : "CORS permission could not be checked." };
      }
      const { data: sessions, error: sessionsError } = await serverClient.from("r2_upload_sessions").select("id,storage_connection_id,movie_id,multipart_upload_id,object_key,file_name,content_type,file_size,file_last_modified,chunk_size,upload_status,uploaded_parts,last_error,created_at,updated_at,movie_title,movie_description,poster_url,is_premium").eq("storage_connection_id", connection.id).order("created_at", { ascending: false });
      if (sessionsError) throw sessionsError;
      const { data: history, error: historyError } = await serverClient.from("r2_upload_history").select("id,session_id,storage_connection_id,movie_id,status,error_message,file_size,started_at,completed_at,created_at").eq("storage_connection_id", connection.id).order("started_at", { ascending: false }).limit(100);
      if (historyError) throw historyError;
      const { data: movies, error: movieError } = await serverClient.rpc("r2_list_movies_admin_server", { _connection_id: connection.id });
      if (movieError) throw movieError;
      const metricsError = metricsResult[0]?.status === "rejected" ? metricsResult[0].reason : null;
      return json({ connectionId: connection.id, health: "healthy", uploadAllowed, ...(corsError ? { corsError } : {}), ...(metricsError ? { metricsError: { status: metricsError instanceof HttpError ? metricsError.status : undefined, details: metricsError instanceof Error ? metricsError.message : "R2 metrics unavailable." } } : {}), bucketUsageBytes: usageBytes, bucketObjectCount: objectCount, metricsDate: metrics?.datetime ?? null, files: latestFiles, isTruncated: listed.isTruncated, sessions: sessions ?? [], history: history ?? [], movies: (movies ?? []) as MovieRow[], lastCheckedAt: new Date().toISOString() });
    }

    if (action === "list-files") {
      const connection = await getRuntimeContext(client, text(body.connectionId, "Storage ID", 64), serverClient);
      const prefix = typeof body.prefix === "string" ? body.prefix.slice(0, 1024) : "videos/";
      const maxKeys = typeof body.maxKeys === "number" ? safeInteger(body.maxKeys, "Maximum keys", 1) : 100;
      return json(await listObjects(connection, prefix, maxKeys));
    }

    if (action === "catalog-import-existing-file") {
      const connection = await getConnection(client, text(body.connectionId, "Storage ID", 64), false, serverClient);
      const input = {
        key: body.key,
        title: body.title,
        description: body.description,
        posterUrl: body.posterUrl,
        isPremium: body.isPremium,
        genre: body.genre,
      };
      const validationError = validateExistingMovieInput(input);
      if (validationError) throw new HttpError(validationError, 400);
      const key = input.key as string;
      const { data: existing, error: existingError } = await serverClient.from("r2_movies")
        .select("id,title").eq("storage_connection_id", connection.id).eq("object_key", key).maybeSingle();
      if (existingError) throw new HttpError("আগের movie record যাচাই করা যায়নি।", 500);
      if (existing) throw new HttpError(`এই ফাইলটি আগে থেকেই “${existing.title}” নামে catalog-এ আছে।`, 409);

      const headResponse = await clientFor(connection).fetch(objectUrl(connection, key), { method: "HEAD" });
      if (headResponse.status === 404) throw new HttpError("এই ভিডিও ফাইলটি নির্বাচিত bucket-এ পাওয়া যায়নি।", 404);
      if (!headResponse.ok) {
        const detail = await headResponse.text().catch(() => "");
        throw new HttpError(`ভিডিও ফাইল যাচাই করা যায়নি [${headResponse.status}]: ${detail.slice(0, 300)}`, headResponse.status);
      }
      const fileSize = Number(headResponse.headers.get("Content-Length"));
      if (!Number.isSafeInteger(fileSize) || fileSize <= 0) throw new HttpError("ভিডিওর ফাইল আকার যাচাই করা যায়নি।", 422);
      const fileType = getExistingVideoContentType(key, headResponse.headers.get("Content-Type"));
      const { data: movie, error: insertError } = await serverClient.from("r2_movies").insert({
        title: (input.title as string).trim(),
        description: input.description as string,
        poster_url: (input.posterUrl as string).trim(),
        storage_connection_id: connection.id,
        bucket_name: connection.bucket_name,
        object_key: key,
        file_size: fileSize,
        file_type: fileType,
        upload_status: "uploaded",
        is_premium: input.isPremium as boolean,
        genre: normalizeMovieGenre(input.genre),
      }).select("id,title").single();
      if (insertError || !movie) {
        if (insertError?.code === "23505") throw new HttpError("এই ফাইলটি ইতিমধ্যে catalog-এ যোগ হয়েছে।", 409);
        throw new HttpError(insertError?.message || "ভিডিওটি catalog-এ যোগ করা যায়নি।", 500);
      }
      return json({ movie, imported: true });
    }

    if (action === "update-movie-catalog") {
      const movieId = text(body.movieId, "Movie ID", 64);
      const { data: existing, error: lookupError } = await serverClient.from("r2_movies")
        .select("id,object_key,upload_status").eq("id", movieId).maybeSingle();
      if (lookupError) throw new HttpError("মুভির তথ্য যাচাই করা যায়নি।", 500);
      if (!existing || existing.upload_status !== "uploaded") throw new HttpError("সক্রিয় catalog মুভিটি পাওয়া যায়নি।", 404);
      const input = { key: existing.object_key, title: body.title, description: body.description, posterUrl: body.posterUrl, isPremium: body.isPremium, genre: body.genre };
      const validationError = validateExistingMovieInput(input);
      if (validationError) throw new HttpError(validationError, 400);
      const { data: updated, error: updateError } = await serverClient.from("r2_movies").update({
        title: (input.title as string).trim(),
        description: input.description as string,
        poster_url: (input.posterUrl as string).trim(),
        is_premium: input.isPremium as boolean,
        // Only touch genre when the caller sent it, so an older client
        // cannot wipe an assigned genre by omitting the field.
        ...("genre" in body ? { genre: normalizeMovieGenre(body.genre) } : {}),
        updated_at: new Date().toISOString(),
      }).eq("id", movieId).eq("upload_status", "uploaded").select("id").maybeSingle();
      if (updateError || !updated) throw new HttpError(updateError?.message || "মুভির তথ্য আপডেট করা যায়নি।", 500);
      return json({ updated: true });
    }

    if (action === "movie-preview-url") {
      const movieId = text(body.movieId, "Movie ID", 64);
      const { data: movie, error: movieError } = await serverClient.from("r2_movies")
        .select("title,description,poster_url,is_premium,storage_connection_id,bucket_name,object_key,upload_status")
        .eq("id", movieId).maybeSingle();
      if (movieError || !movie || movie.upload_status !== "uploaded") throw new HttpError("সক্রিয় মুভিটি পাওয়া যায়নি।", 404);
      const keyError = validateExistingMovieInput({ key: movie.object_key, title: movie.title, description: movie.description, posterUrl: movie.poster_url, isPremium: movie.is_premium });
      if (keyError) throw new HttpError("ভিডিওর সংরক্ষিত file path যাচাই করা যায়নি।", 409);
      const connection = await getRuntimeContext(client, movie.storage_connection_id, serverClient);
      const previewUrl = new URL(objectUrl(connection, movie.object_key));
      previewUrl.searchParams.set("X-Amz-Expires", "900");
      const signed = await clientFor(connection).sign(new Request(previewUrl), { aws: { signQuery: true } });
      return json({ url: signed.url, expiresIn: 900 });
    }

    if (action === "delete-movie-catalog") {
      if (body.confirm !== true) throw new HttpError("ভিডিও ও R2 ফাইল মুছতে নিশ্চিতকরণ লাগবে।", 400);
      const movieId = text(body.movieId, "Movie ID", 64);
      const { data: movie, error: movieError } = await serverClient.from("r2_movies")
        .select("id,title,description,poster_url,is_premium,storage_connection_id,bucket_name,object_key,upload_status")
        .eq("id", movieId).maybeSingle();
      if (movieError || !movie || movie.upload_status !== "uploaded") throw new HttpError("সক্রিয় catalog মুভিটি পাওয়া যায়নি।", 404);
      const { data: linkedEpisode, error: episodeError } = await serverClient.from("episodes")
        .select("id").eq("r2_movie_id", movieId).limit(1).maybeSingle();
      if (episodeError) throw new HttpError("মুভিটি কোনো পর্বে যুক্ত আছে কি না যাচাই করা যায়নি; কিছুই মুছিনি।", 500);
      if (linkedEpisode) throw new HttpError("এই মুভিটি একটি সিরিজের পর্বে যুক্ত আছে। আগে পর্ব থেকে R2 মুভির লিংক সরান; কোনো ফাইল বা তথ্য মুছিনি।", 409);
      const keyError = validateExistingMovieInput({ key: movie.object_key, title: movie.title, description: movie.description, posterUrl: movie.poster_url, isPremium: movie.is_premium });
      if (keyError) throw new HttpError("ভিডিওর সংরক্ষিত file path যাচাই করা যায়নি; কিছুই মুছিনি।", 409);
      const connection = await getRuntimeContext(client, movie.storage_connection_id, serverClient);
      const objectResponse = await clientFor(connection).fetch(objectUrl(connection, movie.object_key), { method: "DELETE" });
      const objectDetails = await objectResponse.text().catch(() => "");
      if (!objectResponse.ok && objectResponse.status !== 404) {
        throw new HttpError(`R2 ভিডিও মুছতে পারেনি [${objectResponse.status}]: ${objectDetails.slice(0, 250)}`, objectResponse.status);
      }
      const { data: removed, error: deleteError } = await serverClient.from("r2_movies")
        .delete().eq("id", movieId).eq("upload_status", "uploaded").select("id").maybeSingle();
      if (deleteError || !removed) throw new HttpError("R2 ফাইল মুছে গেছে, কিন্তু catalog রেকর্ড সরেনি। একই মুছার কাজ আবার চেষ্টা করুন; file না থাকলেও রেকর্ড সরানো যাবে।", 500);
      return json({ deleted: true, objectAlreadyMissing: objectResponse.status === 404 });
    }

    if (action === "test-connection") {
      const id = text(body.connectionId, "Storage ID", 64);
      return json(await startConnectionTest(client, serverClient, id));
    }

    if (action === "upload-start") {
      const connection = await getConnection(client, text(body.connectionId, "Storage ID", 64), false, serverClient);
      await assertBucketAllowsBrowserUpload(connection, request.headers.get("Origin") ?? "");
      const result = await startMultipart(serverClient, userId, connection, body);
      return json(result);
    }

    if (action === "upload-refresh") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const { data: session, error } = await serverClient.from("r2_upload_sessions").select("*").eq("id", sessionId).maybeSingle();
      if (error || !session) throw new HttpError("Upload session not found.", 404);
      if (!TRANSITIONS[session.upload_status]?.has("uploading")) throw new HttpError("Upload session is already closed.", 409);
      const connection = await getConnection(client, session.storage_connection_id, false, serverClient);
      await assertBucketAllowsBrowserUpload(connection, request.headers.get("Origin") ?? "");
      const partSize = Number(session.chunk_size);
      const totalParts = Math.ceil(Number(session.file_size) / partSize);
      const knownParts = session.uploaded_parts as Part[];
      if (!TRANSITIONS[session.upload_status]?.has("uploading")) throw new HttpError("Upload session is already closed.", 409);
      if (session.upload_status !== "uploading") {
        await updateSessionStatus(serverClient, sessionId, { upload_status: "uploading", last_error: null }, ["paused", "failed"]);
        await updateHistoryForSession(serverClient, sessionId, { status: "uploading", error_message: null, completed_at: null });
      }
      const urls = [];
      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        if (knownParts.some((part) => part.partNumber === partNumber)) continue;
        const start = (partNumber - 1) * partSize;
        const end = Math.min(start + partSize, Number(session.file_size));
        const signedUrl = new URL(objectUrl(connection, session.object_key));
        signedUrl.searchParams.set("partNumber", String(partNumber));
        signedUrl.searchParams.set("uploadId", session.multipart_upload_id ?? "");
        signedUrl.searchParams.set("X-Amz-Expires", "3600");
        const signed = await clientFor(connection).sign(new Request(signedUrl, { method: "PUT", headers: { "Content-Type": session.content_type } }), { aws: { signQuery: true } });
        urls.push({ partNumber, start, end, url: signed.url });
      }
      return json({ sessionId, uploadId: session.multipart_upload_id, key: session.object_key, fileName: session.file_name, fileSize: session.file_size, chunkSize: partSize, uploadedParts: knownParts, partUrls: urls });
    }

    if (action === "upload-part-saved") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const partNumber = safeInteger(body.partNumber, "Part number", 1);
      const etag = text(body.etag, "ETag", 512).replace(/^"|"$/g, "");
      const size = safeInteger(body.size, "Part size", 1);
      const { data: session, error } = await serverClient.from("r2_upload_sessions").select("uploaded_parts,file_size,chunk_size,storage_connection_id,upload_status").eq("id", sessionId).maybeSingle();
      if (error || !session) throw new HttpError("Upload session not found.", 404);
      if (session.upload_status !== "uploading") throw new HttpError("Upload must be refreshed before saving another part.", 409);
      const totalParts = Math.ceil(Number(session.file_size) / Number(session.chunk_size));
      if (partNumber > totalParts) throw new HttpError("Part number is outside the upload session.");
      const expectedSize = partNumber === totalParts
        ? Number(session.file_size) - (totalParts - 1) * Number(session.chunk_size)
        : Number(session.chunk_size);
      if (size !== expectedSize) throw new HttpError("Uploaded part size does not match the session.");
      const parts = Array.isArray(session.uploaded_parts) ? session.uploaded_parts as Part[] : [];
      const nextPart: Part = { partNumber, etag, size };
      const merged = [...parts.filter((part) => part.partNumber !== partNumber), nextPart].sort((a, b) => a.partNumber - b.partNumber);
      const { data: updated, error: saveError } = await serverClient.from("r2_upload_sessions").update({ uploaded_parts: merged, upload_status: "uploading", last_error: null, updated_at: new Date().toISOString() }).eq("id", sessionId).eq("storage_connection_id", session.storage_connection_id).eq("upload_status", session.upload_status).select("id").maybeSingle();
      if (saveError || !updated) throw new HttpError(saveError?.message || "Upload session changed; refresh before retrying.", 409);
      return json({ saved: true, uploadedParts: merged });
    }

    if (action === "upload-pause") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const session = await updateSessionStatus(serverClient, sessionId, { upload_status: "paused" }, ["uploading"]);
      await updateHistoryForSession(serverClient, sessionId, { status: "paused" });
      await updateStatus(serverClient, await getConnection(client, session.storage_connection_id, true, serverClient), "healthy");
      return json({ paused: true });
    }

    if (action === "upload-fail") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const message = typeof body.error === "string" ? body.error.slice(0, 1000) : "Upload failed";
      const session = await updateSessionStatus(serverClient, sessionId, { upload_status: "failed", last_error: message }, ["uploading", "paused", "failed"]);
      await updateHistoryForSession(serverClient, sessionId, { status: "failed", error_message: message, completed_at: new Date().toISOString() });
      return json({ failed: true });
    }

    if (action === "upload-complete" || action === "upload-cancel") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const { data: session, error } = await serverClient.from("r2_upload_sessions").select("*").eq("id", sessionId).maybeSingle();
      if (error || !session) throw new HttpError("Upload session not found.", 404);
      const allowedStatuses = action === "upload-cancel" ? ["uploading", "paused", "failed"] : ["uploading"];
      if (!allowedStatuses.includes(session.upload_status)) throw new HttpError("এই upload session ইতিমধ্যে বন্ধ হয়েছে।", 409);
      const connection = await getConnection(client, session.storage_connection_id, action === "upload-cancel", serverClient);
      const s3 = clientFor(connection);
      const target = new URL(objectUrl(connection, session.object_key));
      target.searchParams.set("uploadId", session.multipart_upload_id ?? "");
      if (action === "upload-cancel") {
        const response = await s3.fetch(target.toString(), { method: "DELETE" });
        const bodyText = await response.text();
        if (!response.ok) throw new HttpError(`Multipart upload abort failed [${response.status}]: ${bodyText}`, response.status);
        await updateSessionStatus(serverClient, sessionId, { upload_status: "cancelled" }, ["uploading", "paused", "failed"]);
        await updateHistoryForSession(serverClient, sessionId, { status: "cancelled", completed_at: new Date().toISOString() });
        return json({ cancelled: true });
      }
      const parts = Array.isArray(session.uploaded_parts) ? session.uploaded_parts as Part[] : [];
      const expected = Math.ceil(Number(session.file_size) / Number(session.chunk_size));
      if (parts.length !== expected || parts.some((part, index) => part.partNumber !== index + 1 || !part.etag)) throw new HttpError("সব upload part সম্পূর্ণ হয়নি।", 409);
      const xml = `<CompleteMultipartUpload>${parts.map((part) => `<Part><PartNumber>${part.partNumber}</PartNumber><ETag>"${escapeXml(part.etag)}"</ETag></Part>`).join("")}</CompleteMultipartUpload>`;
      const complete = await s3.fetch(target.toString(), { method: "POST", headers: { "Content-Type": "application/xml" }, body: xml });
      const completeXml = await complete.text();
      if (!complete.ok || /<Error>/i.test(completeXml)) throw new HttpError(`Multipart upload completion failed [${complete.status}]: ${completeXml}`, complete.status || 502);
      const movieTitle = typeof session.movie_title === "string" && session.movie_title.trim() ? session.movie_title : String(session.file_name).replace(/\.[^.]*$/, "");
      const description = typeof session.movie_description === "string" ? session.movie_description : "";
      const posterUrl = typeof session.poster_url === "string" ? session.poster_url : "";
      const isPremium = session.is_premium === true;
      const genre = normalizeMovieGenre(session.movie_genre);
      const { data: movie, error: movieError } = await serverClient.from("r2_movies").insert({
        title: movieTitle,
        description,
        poster_url: posterUrl,
        storage_connection_id: connection.id,
        bucket_name: connection.bucket_name,
        object_key: session.object_key,
        file_size: session.file_size,
        file_type: session.content_type,
        upload_status: "uploaded",
        is_premium: isPremium,
        genre,
      }).select("*").single();
      if (movieError || !movie) {
        await updateSessionStatus(serverClient, sessionId, { upload_status: "failed", last_error: "Movie metadata save failed" }, ["uploading"]);
        throw new HttpError("File uploaded, but movie record could not be saved. It remains in the selected bucket for recovery.", 500);
      }
      await updateSessionStatus(serverClient, sessionId, { movie_id: movie.id, upload_status: "completed", last_error: null }, ["uploading"]);
      await updateHistoryForSession(serverClient, sessionId, { movie_id: movie.id, status: "completed", completed_at: new Date().toISOString() });
      await updateStatus(serverClient, connection, "healthy");
      return json({ movie, completed: true });
    }

    if (action === "link-movie-to-episode") {
      const movieId = text(body.movieId, "Movie ID", 64);
      const episodeId = text(body.episodeId, "Episode ID", 64);
      const { data: movie } = await serverClient.from("r2_movies").select("id,upload_status").eq("id", movieId).maybeSingle();
      if (!movie || movie.upload_status !== "uploaded") throw new HttpError("Uploaded movie not found.", 404);
      const { data: episode, error: episodeError } = await client.from("episodes").select("id,video_url").eq("id", episodeId).maybeSingle();
      if (episodeError || !episode) throw new HttpError("Episode not found.", 404);
      if (typeof episode.video_url === "string" && episode.video_url.trim() && body.replaceExisting !== true) {
        throw new HttpError("This episode already has an external video link. Confirm before replacing it.", 409);
      }
      if (body.replaceExisting !== true && body.preserveExternalLink !== true) {
        throw new HttpError("Confirm that the old external video link should remain available as a fallback.", 409);
      }
      const selectedSeriesId = typeof body.seriesId === "string" ? body.seriesId : "";
      const selectedSeasonId = typeof body.seasonId === "string" ? body.seasonId : "";
      const { data: season, error: seasonError } = await client.from("seasons").select("id,series_id").eq("id", selectedSeasonId).maybeSingle();
      if (seasonError || !season || season.series_id !== selectedSeriesId) throw new HttpError("Episode does not belong to the selected series and season.", 400);
      const { error } = await client.from("episodes").update({
        r2_movie_id: movieId,
      }).eq("id", episodeId).eq("season_id", selectedSeasonId);
      if (error) throw error;
      return json({ linked: true });
    }

    if (action === "customer-movies" || action === "customer-playback") {
      throw new HttpError("Customer movie listings and playback use the separate customer service.", 410);
    }

    if (action === "playback-url") {
      throw new HttpError("Playback links are issued through the customer playback service.", 410);
    }

    throw new HttpError("এই অনুরোধটি গ্রহণ করা যাচ্ছে না।");
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    const message = error instanceof Error ? error.message : "R2 request failed.";
    if (status >= 500) console.error("R2 storage manager request failed:", message);
    return json({ error: message }, status);
  }
});