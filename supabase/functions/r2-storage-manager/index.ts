import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const ENCRYPTION_KEY_NAME = "R2_CREDENTIALS_ENCRYPTION_KEY";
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
type Credentials = { accessKeyId: string; secretAccessKey: string };
type R2Context = Connection & { credentials: Credentials };
type Part = { partNumber: number; etag: string; size: number };
type MovieRow = {
  id: string; title: string; description: string; poster_url: string;
  storage_connection_id: string; bucket_name: string; object_key: string;
  file_size: number; file_type: string; upload_status: string; is_premium: boolean;
  uploaded_at: string; created_at: string; updated_at: string;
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
  return { accessKeyId: parsed.accessKeyId, secretAccessKey: parsed.secretAccessKey };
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
  if (!url || !anon) throw new HttpError("অ্যাডমিন যাচাই করা যাচ্ছে না।", 500);
  const client = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error } = await client.auth.getUser(accessToken);
  if (error || !user) throw new HttpError("আপনার সেশনটি মেয়াদোত্তীর্ণ। আবার প্রবেশ করুন।", 401);
  const { data: role, error: roleError } = await client.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !role) throw new HttpError("শুধু অ্যাডমিন এই সুবিধা ব্যবহার করতে পারবেন।", 403);
  return { client, user };
}

async function getConnection(client: ReturnType<typeof createClient>, id: string, includeDisabled = false): Promise<R2Context> {
  const { data, error } = await client.from("r2_storage_connections")
    .select("id,storage_name,account_id,bucket_name,endpoint_url,is_enabled,priority,connection_status,last_tested_at,usage_bytes,object_count,usage_checked_at,created_at,updated_at,archived_at")
    .eq("id", id).is("archived_at", null).maybeSingle();
  if (error || !data) throw new HttpError("Storage connection পাওয়া যায়নি।", 404);
  const connection = data as Connection;
  if (!includeDisabled && !connection.is_enabled) throw new HttpError("এই storage বন্ধ আছে।", 409);
  const { data: runtime, error: runtimeError } = await client.rpc("r2_get_connection_runtime", { _id: id });
  if (runtimeError || !runtime?.length) throw new HttpError("Storage credentials পাওয়া যায়নি।", 404);
  return { ...connection, credentials: await decryptCredentials(runtime[0].encrypted_credentials) };
}

async function getRuntimeContext(client: ReturnType<typeof createClient>, connectionId: string): Promise<R2Context> {
  return getConnection(client, connectionId, true);
}

async function updateStatus(client: ReturnType<typeof createClient>, connection: R2Context, status: "healthy" | "unhealthy", usageBytes?: number, objectCount?: number) {
  const { error } = await client.rpc("r2_update_connection_status", {
    _id: connection.id,
    _status: status,
    _usage_bytes: usageBytes ?? null,
    _object_count: objectCount ?? null,
    _checked_at: new Date().toISOString(),
  });
  if (error) console.error("R2 connection status could not be updated:", error.message);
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
  const response = await clientFor(connection).fetch(`${objectUrl(connection)}?cors`);
  const body = await response.text();
  if (!response.ok) {
    throw new HttpError(`এই bucket-এর upload permission যাচাই করা যায়নি [${response.status}]: ${body}`, response.status);
  }
  const rules = [...body.matchAll(/<CORSRule>([\s\S]*?)<\/CORSRule>/gi)].map((match) => {
    const rule = match[1] ?? "";
    const valuesFor = (tag: string) => [...rule.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "gi"))]
      .map((entry) => entry[1]?.replaceAll("&amp;", "&").trim() ?? "");
    return { origins: valuesFor("AllowedOrigin"), methods: valuesFor("AllowedMethod") };
  });
  const allowed = rules.some((rule) => rule.origins.includes(origin) && rule.methods.includes("PUT"));
  if (!allowed) throw new HttpError("এই সাইটের জন্য bucket-এ browser upload permission চালু নেই।", 403);
}

async function startMultipart(client: ReturnType<typeof createClient>, userId: string, connection: R2Context, body: Record<string, unknown>) {
  const fileName = text(body.fileName, "File name", 255);
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!VIDEO_EXTENSIONS.has(extension)) throw new HttpError("শুধু ভিডিও ফাইল আপলোড করা যাবে।");
  const fileSize = safeInteger(body.fileSize, "File size", 1);
  if (fileSize > MAX_SINGLE_UPLOAD) throw new HttpError("একটি ভিডিও সর্বোচ্চ 5 GiB হতে পারে।", 413);
  const contentType = typeof body.contentType === "string" ? body.contentType.split(";")[0]?.trim().slice(0, 127) : "video/mp4";
  const requestedChunkSize = typeof body.chunkSize === "number" ? safeInteger(body.chunkSize, "Chunk size", MIN_PART_SIZE) : DEFAULT_PART_SIZE;
  const chunkSize = Math.min(Math.max(requestedChunkSize, MIN_PART_SIZE), MAX_PART_SIZE);
  const safeExtension = /^[a-z0-9]{1,8}$/.test(extension) ? extension : "mp4";
  const baseName = fileName.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "movie";
  const key = `videos/${Date.now()}-${crypto.randomUUID()}-${baseName}.${safeExtension}`;
  const signedClient = clientFor(connection);
  const initiateResponse = await signedClient.fetch(objectUrl(connection, key), { method: "POST", headers: { "Content-Type": contentType || "application/octet-stream" } });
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
    chunk_size: chunkSize,
    upload_status: "uploading",
    uploaded_parts: [],
    user_id: userId,
  }).select("id").single();
  if (error || !session) {
    const abort = new URL(objectUrl(connection, key));
    abort.searchParams.set("uploadId", uploadId);
    await signedClient.fetch(abort.toString(), { method: "DELETE" }).catch(() => undefined);
    throw new HttpError("Upload session could not be saved.", 500);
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
  const { error: historyError } = await client.from("r2_upload_history").insert({ storage_connection_id: connection.id, file_size: fileSize, status: "uploading" });
  if (historyError) console.error("R2 upload history insert failed:", historyError.message);
  return { sessionId: session.id, uploadId, key, fileName, fileSize, chunkSize, partUrls };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);
  let client: ReturnType<typeof createClient>;
  let userId = "";
  try {
    ({ client, user: { id: userId } } = await requireAdmin(request));
    let body: unknown;
    try { body = await request.json(); } catch { throw new HttpError("অনুরোধের তথ্য পড়া যায়নি।"); }
    if (!isRecord(body)) throw new HttpError("অনুরোধের তথ্য সঠিক নয়।");
    const action = text(body.action, "Action", 64);

    if (action === "list-connections") {
      const { data, error } = await client.from("r2_storage_connections")
        .select("id,storage_name,account_id,bucket_name,endpoint_url,is_enabled,priority,connection_status,last_tested_at,usage_bytes,object_count,usage_checked_at,created_at,updated_at,archived_at")
        .order("priority", { ascending: false }).order("created_at", { ascending: true });
      if (error) throw error;
      const connections = (data ?? []).filter((entry) => !entry.archived_at).map((entry) => ({
        ...entry,
        s3Configured: Boolean(Deno.env.get(ENCRYPTION_KEY_NAME)),
      }));
      const { data: sessions } = await client.from("r2_upload_sessions").select("id,storage_connection_id,movie_id,multipart_upload_id,object_key,file_name,content_type,file_size,chunk_size,upload_status,uploaded_parts,last_error,user_id,created_at,updated_at").order("created_at", { ascending: false });
      const { data: history } = await client.from("r2_upload_history").select("id,storage_connection_id,movie_id,status,error_message,file_size,started_at,completed_at,created_at").order("started_at", { ascending: false }).limit(200);
      const { data: movies, error: moviesError } = await client.rpc("r2_list_movies_admin", { _connection_id: null });
      if (moviesError) throw moviesError;
      return json({ connections, sessions: sessions ?? [], history: history ?? [], movies: (movies ?? []) as MovieRow[] });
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
      if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucketName)) throw new HttpError("R2 bucket name format is invalid.");
      const accessKeyId = text(body.accessKeyId, "Access Key ID", 255);
      const secretAccessKey = text(body.secretAccessKey, "Secret Access Key", 512);
      const enabled = body.isEnabled === undefined ? true : body.isEnabled;
      if (typeof enabled !== "boolean") throw new HttpError("Enabled status is invalid.");
      const priority = body.priority === undefined ? 0 : safeInteger(body.priority, "Priority");
      const encrypted = await encryptCredentials({ accessKeyId, secretAccessKey });
      const { data: savedId, error } = await client.rpc("r2_save_connection", {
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
      const { error } = await client.from("r2_storage_connections").update({ is_enabled: body.enabled, updated_at: new Date().toISOString() }).eq("id", id).is("archived_at", null);
      if (error) throw error;
      return json({ updated: true });
    }

    if (action === "archive-connection") {
      if (body.confirm !== true) throw new HttpError("Connection archive confirmation is required.");
      const id = text(body.connectionId, "Storage ID", 64);
      const { data, error } = await client.rpc("r2_archive_connection", { _id: id });
      if (error || !data?.length) throw new HttpError(error?.message || "Connection archive failed.", 500);
      return json({ archived: data[0].archived, movieCount: data[0].movie_count });
    }

    if (action === "overview" || action === "test-connection") {
      const connection = await getRuntimeContext(client, text(body.connectionId, "Storage ID", 64));
      const listed = await listObjects(connection, "videos/", 1000);
      const latestFiles = listed.files.sort((a, b) => b.key.localeCompare(a.key)).slice(0, 50);
      const usageBytes = listed.files.reduce((sum, file) => sum + (Number.isFinite(file.size) ? file.size : 0), 0);
      await updateStatus(client, connection, "healthy", usageBytes, listed.files.length);
      const { data: sessions } = await client.from("r2_upload_sessions").select("id,storage_connection_id,movie_id,multipart_upload_id,object_key,file_name,content_type,file_size,chunk_size,upload_status,uploaded_parts,last_error,user_id,created_at,updated_at").eq("storage_connection_id", connection.id).order("created_at", { ascending: false });
      const { data: history } = await client.from("r2_upload_history").select("id,storage_connection_id,movie_id,status,error_message,file_size,started_at,completed_at,created_at").eq("storage_connection_id", connection.id).order("started_at", { ascending: false }).limit(100);
      const { data: movies, error: movieError } = await client.rpc("r2_list_movies_admin", { _connection_id: connection.id });
      if (movieError) throw movieError;
      return json({ connectionId: connection.id, health: "healthy", uploadAllowed: true, bucketUsageBytes: usageBytes, bucketObjectCount: listed.files.length, files: latestFiles, isTruncated: listed.isTruncated, sessions: sessions ?? [], history: history ?? [], movies: (movies ?? []) as MovieRow[], lastCheckedAt: new Date().toISOString() });
    }

    if (action === "list-files") {
      const connection = await getRuntimeContext(client, text(body.connectionId, "Storage ID", 64));
      const prefix = typeof body.prefix === "string" ? body.prefix.slice(0, 1024) : "videos/";
      const maxKeys = typeof body.maxKeys === "number" ? safeInteger(body.maxKeys, "Maximum keys", 1) : 100;
      return json(await listObjects(connection, prefix, maxKeys));
    }

    if (action === "upload-start") {
      const connection = await getConnection(client, text(body.connectionId, "Storage ID", 64));
      await assertBucketAllowsBrowserUpload(connection, request.headers.get("Origin") ?? "");
      const result = await startMultipart(client, userId, connection, body);
      return json(result);
    }

    if (action === "upload-refresh") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const { data: session, error } = await client.from("r2_upload_sessions").select("*").eq("id", sessionId).maybeSingle();
      if (error || !session) throw new HttpError("Upload session not found.", 404);
      const connection = await getConnection(client, session.storage_connection_id);
      await assertBucketAllowsBrowserUpload(connection, request.headers.get("Origin") ?? "");
      const partSize = Number(session.chunk_size);
      const totalParts = Math.ceil(Number(session.file_size) / partSize);
      const knownParts = session.uploaded_parts as Part[];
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
      const { data: session, error } = await client.from("r2_upload_sessions").select("uploaded_parts,file_size,chunk_size").eq("id", sessionId).maybeSingle();
      if (error || !session) throw new HttpError("Upload session not found.", 404);
      const totalParts = Math.ceil(Number(session.file_size) / Number(session.chunk_size));
      if (partNumber > totalParts) throw new HttpError("Part number is outside the upload session.");
      const parts = Array.isArray(session.uploaded_parts) ? session.uploaded_parts as Part[] : [];
      const nextPart: Part = { partNumber, etag, size };
      const merged = [...parts.filter((part) => part.partNumber !== partNumber), nextPart].sort((a, b) => a.partNumber - b.partNumber);
      const { error: saveError } = await client.from("r2_upload_sessions").update({ uploaded_parts: merged, upload_status: "uploading", updated_at: new Date().toISOString() }).eq("id", sessionId);
      if (saveError) throw saveError;
      return json({ saved: true, uploadedParts: merged });
    }

    if (action === "upload-pause") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const { error } = await client.from("r2_upload_sessions").update({ upload_status: "paused", updated_at: new Date().toISOString() }).eq("id", sessionId);
      if (error) throw error;
      return json({ paused: true });
    }

    if (action === "upload-fail") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const message = typeof body.error === "string" ? body.error.slice(0, 1000) : "Upload failed";
      const { data: session } = await client.from("r2_upload_sessions").select("storage_connection_id,file_size").eq("id", sessionId).maybeSingle();
      if (!session) throw new HttpError("Upload session not found.", 404);
      await client.from("r2_upload_sessions").update({ upload_status: "failed", last_error: message, updated_at: new Date().toISOString() }).eq("id", sessionId);
      await client.from("r2_upload_history").update({ status: "failed", error_message: message, completed_at: new Date().toISOString() }).eq("storage_connection_id", session.storage_connection_id).eq("status", "uploading").eq("file_size", session.file_size);
      await updateStatus(client, await getConnection(client, session.storage_connection_id, true), "unhealthy");
      return json({ failed: true });
    }

    if (action === "upload-complete" || action === "upload-cancel") {
      const sessionId = text(body.sessionId, "Upload session", 64);
      const { data: session, error } = await client.from("r2_upload_sessions").select("*").eq("id", sessionId).maybeSingle();
      if (error || !session) throw new HttpError("Upload session not found.", 404);
      const connection = await getConnection(client, session.storage_connection_id, action === "upload-cancel");
      const s3 = clientFor(connection);
      const target = new URL(objectUrl(connection, session.object_key));
      target.searchParams.set("uploadId", session.multipart_upload_id ?? "");
      if (action === "upload-cancel") {
        const response = await s3.fetch(target.toString(), { method: "DELETE" });
        const bodyText = await response.text();
        if (!response.ok) throw new HttpError(`Multipart upload abort failed [${response.status}]: ${bodyText}`, response.status);
        await client.from("r2_upload_sessions").update({ upload_status: "cancelled", updated_at: new Date().toISOString() }).eq("id", sessionId);
        await client.from("r2_upload_history").update({ status: "cancelled", completed_at: new Date().toISOString() }).eq("storage_connection_id", session.storage_connection_id).eq("status", "uploading").eq("file_size", session.file_size);
        return json({ cancelled: true });
      }
      const parts = Array.isArray(session.uploaded_parts) ? session.uploaded_parts as Part[] : [];
      const expected = Math.ceil(Number(session.file_size) / Number(session.chunk_size));
      if (parts.length !== expected || parts.some((part, index) => part.partNumber !== index + 1 || !part.etag)) throw new HttpError("সব upload part সম্পূর্ণ হয়নি।", 409);
      const xml = `<CompleteMultipartUpload>${parts.map((part) => `<Part><PartNumber>${part.partNumber}</PartNumber><ETag>"${escapeXml(part.etag)}"</ETag></Part>`).join("")}</CompleteMultipartUpload>`;
      const complete = await s3.fetch(target.toString(), { method: "POST", headers: { "Content-Type": "application/xml" }, body: xml });
      const completeXml = await complete.text();
      if (!complete.ok || /<Error>/i.test(completeXml)) throw new HttpError(`Multipart upload completion failed [${complete.status}]: ${completeXml}`, complete.status || 502);
      const movieTitle = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 255) : String(session.file_name).replace(/\.[^.]*$/, "");
      const description = typeof body.description === "string" ? body.description.slice(0, 5000) : "";
      const posterUrl = typeof body.posterUrl === "string" ? body.posterUrl.slice(0, 2048) : "";
      const isPremium = body.isPremium === true;
      const { data: movie, error: movieError } = await client.from("r2_movies").insert({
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
      }).select("*").single();
      if (movieError || !movie) {
        await client.from("r2_upload_sessions").update({ upload_status: "failed", last_error: "Movie metadata save failed", updated_at: new Date().toISOString() }).eq("id", sessionId);
        throw new HttpError("File uploaded, but movie record could not be saved. It remains in the selected bucket for recovery.", 500);
      }
      await client.from("r2_upload_sessions").update({ movie_id: movie.id, upload_status: "completed", updated_at: new Date().toISOString() }).eq("id", sessionId);
      await client.from("r2_upload_history").update({ movie_id: movie.id, status: "completed", completed_at: new Date().toISOString() }).eq("storage_connection_id", connection.id).eq("status", "uploading").eq("file_size", session.file_size);
      await updateStatus(client, connection, "healthy");
      return json({ movie, completed: true });
    }

    if (action === "link-movie-to-episode") {
      const movieId = text(body.movieId, "Movie ID", 64);
      const episodeId = text(body.episodeId, "Episode ID", 64);
      const { data: movie } = await client.from("r2_movies").select("id,upload_status").eq("id", movieId).maybeSingle();
      if (!movie || movie.upload_status !== "uploaded") throw new HttpError("Uploaded movie not found.", 404);
      const { error } = await client.from("episodes").update({ r2_movie_id: movieId, video_url: "" }).eq("id", episodeId);
      if (error) throw error;
      return json({ linked: true });
    }

    if (action === "playback-url") {
      const movieId = text(body.movieId, "Movie ID", 64);
      const episodeId = typeof body.episodeId === "string" && body.episodeId ? body.episodeId : null;
      const { data, error } = await client.rpc("r2_get_playback_target", { _movie_id: movieId, _episode_id: episodeId });
      if (error || !data?.length) throw new HttpError(error?.message || "ভিডিও দেখা যাচ্ছে না।", error?.code === "42501" ? 403 : 404);
      const target = data[0] as { storage_connection_id: string; bucket_name: string; object_key: string; encrypted_credentials: string; account_id: string; endpoint_url: string };
      const connection = await getRuntimeContext(client, target.storage_connection_id);
      const signedUrl = new URL(objectUrl(connection, target.object_key));
      signedUrl.searchParams.set("X-Amz-Expires", "900");
      const signed = await clientFor(connection).sign(new Request(signedUrl), { aws: { signQuery: true } });
      return json({ url: signed.url, expiresIn: 900 });
    }

    throw new HttpError("এই অনুরোধটি গ্রহণ করা যাচ্ছে না।");
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    const message = error instanceof Error ? error.message : "R2 request failed.";
    if (status >= 500) console.error("R2 storage manager request failed:", message);
    return json({ error: message }, status);
  }
});