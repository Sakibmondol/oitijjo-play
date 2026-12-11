import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as baseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { resolveProjectTransferStatus } from "../_shared/projectTransferState.ts";
import { listLovableProjects, LovableApiError, type LovableProject } from "../_shared/lovableApi.ts";
import { decryptLovableApiKey, encryptLovableApiKey } from "../_shared/lovableCredentials.ts";

const corsHeaders = {
  ...baseCorsHeaders,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Cache-Control": "no-store", "Content-Type": "application/json" },
});

const RECORD_COLUMNS =
  "id,project_name,project_id,destination_email,status,source_account_id,destination_account_id,error_detail,verified_at,created_at,updated_at";
const ACCOUNT_COLUMNS =
  "id,label,email,key_last4,status,last_verified_at,created_at,updated_at";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!token || !url || !anonKey || !serviceRoleKey) {
    throw new Response("অ্যাডমিন সেশন যাচাই করা যায়নি।", { status: 401 });
  }

  const authClient = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(token);
  if (authError || !user) throw new Response("অ্যাডমিন সেশন মেয়াদোত্তীর্ণ; আবার প্রবেশ করুন।", { status: 401 });

  const { data: role, error: roleError } = await authClient.from("user_roles")
    .select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !role) throw new Response("শুধু অ্যাডমিন এই সুবিধা ব্যবহার করতে পারবেন।", { status: 403 });

  const serverClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { serverClient, user };
}

type ServerClient = Awaited<ReturnType<typeof requireAdmin>>["serverClient"];

async function loadAccount(serverClient: ServerClient, accountId: string) {
  const { data, error } = await serverClient
    .from("lovable_transfer_accounts")
    .select("id,label,email,encrypted_api_key,status,last_verified_at")
    .eq("id", accountId)
    .maybeSingle();
  if (error || !data) return null;
  return data as { id: string; label: string; email: string; encrypted_api_key: string; status: string; last_verified_at: string | null };
}

async function markAccountError(serverClient: ServerClient, accountId: string) {
  await serverClient.from("lovable_transfer_accounts")
    .update({ status: "error", updated_at: new Date().toISOString() })
    .eq("id", accountId);
}

async function saveTransferEvent(
  serverClient: ServerClient,
  transferId: string,
  actorId: string,
  eventType: string,
) {
  const { data, error } = await serverClient.from("project_transfer_events")
    .insert({ transfer_id: transferId, actor_id: actorId, event_type: eventType })
    .select("id")
    .single();
  if (error || !data) return null;
  return data.id as string;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);

  try {
    const { serverClient, user } = await requireAdmin(request);
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.action !== "string") return json({ error: "অনুরোধের তথ্য সঠিক নয়।" }, 400);

    if (body.action === "list") {
      const { data: records, error: recordsError } = await serverClient
        .from("project_transfer_records")
        .select(RECORD_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(100);
      if (recordsError) {
        console.error("Project transfer records could not be loaded:", recordsError.message);
        return json({ error: "স্থানান্তরের রেকর্ড আনা যায়নি।" }, 500);
      }

      const recordIds = (records ?? []).map((record) => record.id);
      if (!recordIds.length) return json({ records: [], events: [] });

      const { data: events, error: eventsError } = await serverClient
        .from("project_transfer_events")
        .select("id,transfer_id,event_type,created_at")
        .in("transfer_id", recordIds)
        .order("created_at", { ascending: true });
      if (eventsError) {
        console.error("Project transfer events could not be loaded:", eventsError.message);
        return json({ error: "স্থানান্তরের ইতিহাস আনা যায়নি।" }, 500);
      }

      return json({ records: records ?? [], events: events ?? [] });
    }

    if (body.action === "create") {
      const projectName = typeof body.projectName === "string" ? body.projectName.trim() : "";
      const projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
      const destinationEmail = typeof body.destinationEmail === "string" ? body.destinationEmail.trim() : "";
      const sourceAccountId = typeof body.sourceAccountId === "string" ? body.sourceAccountId.trim() : "";
      const destinationAccountId = typeof body.destinationAccountId === "string" ? body.destinationAccountId.trim() : "";
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinationEmail);
      if (!projectName || projectName.length > 160 || projectId.length > 120 || !validEmail || destinationEmail.length > 320) {
        return json({ error: "প্রজেক্টের নাম ও সঠিক গন্তব্য ইমেইল দিন।" }, 400);
      }
      for (const accountId of [sourceAccountId, destinationAccountId]) {
        if (!accountId) continue;
        const account = await loadAccount(serverClient, accountId);
        if (!account) return json({ error: "সংযুক্ত অ্যাকাউন্ট পাওয়া যায়নি।" }, 404);
      }

      const { data: record, error: createError } = await serverClient
        .from("project_transfer_records")
        .insert({
          project_name: projectName,
          project_id: projectId || null,
          destination_email: destinationEmail,
          source_account_id: sourceAccountId || null,
          destination_account_id: destinationAccountId || null,
          created_by: user.id,
        })
        .select(RECORD_COLUMNS)
        .single();
      if (createError || !record) {
        console.error("Project transfer record could not be created:", createError?.message);
        return json({ error: "স্থানান্তরের রেকর্ড সংরক্ষণ করা যায়নি।" }, 500);
      }

      const eventId = await saveTransferEvent(serverClient, record.id, user.id, "created");
      if (!eventId) {
        await serverClient.from("project_transfer_records").delete().eq("id", record.id);
        console.error("Project transfer event could not be saved");
        return json({ error: "স্থানান্তরের ইতিহাস সংরক্ষণ করা যায়নি।" }, 500);
      }

      return json({ record });
    }

    if (body.action === "report_manual_transfer" || body.action === "cancel") {
      const transferId = typeof body.transferId === "string" ? body.transferId : "";
      if (!transferId) return json({ error: "স্থানান্তরের রেকর্ড পাওয়া যায়নি।" }, 400);

      const { data: current, error: readError } = await serverClient
        .from("project_transfer_records").select("id,status").eq("id", transferId).maybeSingle();
      if (readError || !current) return json({ error: "স্থানান্তরের রেকর্ড পাওয়া যায়নি।" }, 404);

      const nextStatus = resolveProjectTransferStatus(current.status, body.action);
      if (!nextStatus) return json({ error: "এই রেকর্ডের অবস্থাটি আর পরিবর্তন করা যাবে না।" }, 409);

      const eventType = body.action === "report_manual_transfer" ? "manual_transfer_reported" : "cancelled";
      const eventId = await saveTransferEvent(serverClient, transferId, user.id, eventType);
      if (!eventId) return json({ error: "স্থানান্তরের ইতিহাস সংরক্ষণ করা যায়নি।" }, 500);

      const { data: updated, error: updateError } = await serverClient.from("project_transfer_records")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", transferId)
        .eq("status", current.status)
        .select(RECORD_COLUMNS)
        .maybeSingle();
      if (updateError || !updated) {
        await serverClient.from("project_transfer_events").delete().eq("id", eventId);
        if (updateError) console.error("Project transfer status could not be updated:", updateError.message);
        return json({ error: "রেকর্ডটি ইতিমধ্যে বদলেছে; তালিকাটি রিফ্রেশ করে দেখুন।" }, 409);
      }

      return json({ record: updated });
    }

    if (body.action === "connect_account") {
      const label = typeof body.label === "string" ? body.label.trim() : "";
      const email = typeof body.email === "string" ? body.email.trim() : "";
      const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!label || label.length > 120 || !validEmail || email.length > 320 || !apiKey || apiKey.length > 500) {
        return json({ error: "নাম, সঠিক ইমেইল ও API key দিন।" }, 400);
      }

      // Live validation: the key must work against the real Lovable API.
      try {
        await listLovableProjects(apiKey);
      } catch (apiError) {
        if (apiError instanceof LovableApiError) {
          return json({ error: apiError.message }, apiError.status === 401 || apiError.status === 403 ? 401 : 502);
        }
        console.error("Lovable API key validation failed:", apiError instanceof Error ? apiError.message : "Unknown error");
        return json({ error: "Lovable API-র সঙ্গে সংযোগ করা যায়নি।" }, 502);
      }

      let encrypted: string;
      try {
        encrypted = await encryptLovableApiKey(apiKey);
      } catch (encryptError) {
        console.error("Lovable API key could not be encrypted:", encryptError instanceof Error ? encryptError.message : "Unknown error");
        return json({ error: "চাবি সংরক্ষণ করা যায়নি; সার্ভারে এনক্রিপশন প্রস্তুত আছে কি না দেখুন।" }, 503);
      }

      const { data: account, error: insertError } = await serverClient
        .from("lovable_transfer_accounts")
        .insert({
          label,
          email,
          encrypted_api_key: encrypted,
          key_last4: apiKey.slice(-4),
          status: "connected",
          last_verified_at: new Date().toISOString(),
          created_by: user.id,
        })
        .select(ACCOUNT_COLUMNS)
        .single();
      if (insertError || !account) {
        console.error("Lovable account could not be saved:", insertError?.message);
        return json({ error: "অ্যাকাউন্ট সংযোগ করা যায়নি।" }, 500);
      }

      return json({ account });
    }

    if (body.action === "list_accounts") {
      const { data: accounts, error: accountsError } = await serverClient
        .from("lovable_transfer_accounts")
        .select(ACCOUNT_COLUMNS)
        .order("created_at", { ascending: false });
      if (accountsError) {
        console.error("Lovable accounts could not be loaded:", accountsError.message);
        return json({ error: "সংযুক্ত অ্যাকাউন্ট আনা যায়নি।" }, 500);
      }
      return json({ accounts: accounts ?? [] });
    }

    if (body.action === "remove_account") {
      const accountId = typeof body.accountId === "string" ? body.accountId : "";
      if (!accountId) return json({ error: "অ্যাকাউন্ট পাওয়া যায়নি।" }, 400);
      const { error: deleteError } = await serverClient
        .from("lovable_transfer_accounts").delete().eq("id", accountId);
      if (deleteError) {
        console.error("Lovable account could not be removed:", deleteError.message);
        return json({ error: "অ্যাকাউন্ট সরানো যায়নি।" }, 500);
      }
      return json({ ok: true });
    }

    if (body.action === "list_projects" || body.action === "verify_destination") {
      const accountId = typeof body.accountId === "string" ? body.accountId : "";
      if (!accountId) return json({ error: "অ্যাকাউন্ট পাওয়া যায়নি।" }, 400);
      const account = await loadAccount(serverClient, accountId);
      if (!account) return json({ error: "অ্যাকাউন্ট পাওয়া যায়নি।" }, 404);

      let apiKey: string;
      try {
        apiKey = await decryptLovableApiKey(account.encrypted_api_key);
      } catch (decryptError) {
        console.error("Lovable API key could not be decrypted:", decryptError instanceof Error ? decryptError.message : "Unknown error");
        return json({ error: "সংরক্ষিত চাবি পড়া যায়নি।" }, 503);
      }

      let projects: LovableProject[];
      try {
        projects = await listLovableProjects(apiKey);
      } catch (apiError) {
        if (apiError instanceof LovableApiError) {
          if (apiError.status === 401 || apiError.status === 403) await markAccountError(serverClient, accountId);
          return json({ error: apiError.message }, apiError.status === 401 || apiError.status === 403 ? 401 : 502);
        }
        console.error("Lovable projects could not be loaded:", apiError instanceof Error ? apiError.message : "Unknown error");
        return json({ error: "Lovable API-র সঙ্গে সংযোগ করা যায়নি।" }, 502);
      }

      await serverClient.from("lovable_transfer_accounts")
        .update({ status: "connected", last_verified_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", accountId);

      if (body.action === "verify_destination") {
        return json({ ok: true, projectCount: projects.length });
      }
      return json({ projects });
    }

    if (body.action === "verify_transfer") {
      const transferId = typeof body.transferId === "string" ? body.transferId : "";
      if (!transferId) return json({ error: "স্থানান্তরের রেকর্ড পাওয়া যায়নি।" }, 400);

      const { data: record, error: readError } = await serverClient
        .from("project_transfer_records")
        .select("id,project_name,project_id,status,destination_account_id")
        .eq("id", transferId)
        .maybeSingle();
      if (readError || !record) return json({ error: "স্থানান্তরের রেকর্ড পাওয়া যায়নি।" }, 404);
      if (!record.project_id) return json({ error: "এই রেকর্ডে প্রজেক্ট আইডি নেই, তাই যাচাই করা যাবে না।" }, 400);
      if (!record.destination_account_id) {
        return json({ error: "এই রেকর্ডের সঙ্গে কোনো গন্তব্য অ্যাকাউন্ট যুক্ত নেই।" }, 400);
      }

      const account = await loadAccount(serverClient, record.destination_account_id);
      if (!account) return json({ error: "গন্তব্য অ্যাকাউন্ট পাওয়া যায়নি।" }, 404);

      let apiKey: string;
      try {
        apiKey = await decryptLovableApiKey(account.encrypted_api_key);
      } catch (decryptError) {
        console.error("Lovable API key could not be decrypted:", decryptError instanceof Error ? decryptError.message : "Unknown error");
        return json({ error: "সংরক্ষিত চাবি পড়া যায়নি।" }, 503);
      }

      let projects: LovableProject[];
      try {
        projects = await listLovableProjects(apiKey);
      } catch (apiError) {
        if (apiError instanceof LovableApiError) {
          if (apiError.status === 401 || apiError.status === 403) await markAccountError(serverClient, account.id);
          return json({ error: apiError.message }, apiError.status === 401 || apiError.status === 403 ? 401 : 502);
        }
        console.error("Destination projects could not be loaded:", apiError instanceof Error ? apiError.message : "Unknown error");
        return json({ error: "গন্তব্য অ্যাকাউন্টের সঙ্গে সংযোগ করা যায়নি।" }, 502);
      }

      const found = projects.some((project) => project.id === record.project_id);
      const nextStatus = resolveProjectTransferStatus(record.status, found ? "verify" : "mark_failed");
      if (!nextStatus) {
        return json({ error: "এই রেকর্ডের অবস্থায় যাচাই করা যাবে না; আগে Lovable-এ স্থানান্তর সম্পন্ন হয়েছে বলে জানান।" }, 409);
      }

      const eventType = found ? "transfer_verified" : "verification_failed";
      const eventId = await saveTransferEvent(serverClient, transferId, user.id, eventType);
      if (!eventId) return json({ error: "স্থানান্তরের ইতিহাস সংরক্ষণ করা যায়নি।" }, 500);

      const errorDetail = found
        ? null
        : "গন্তব্য অ্যাকাউন্টে এই প্রজেক্ট আইডিটি পাওয়া যায়নি। Lovable-এ Transfer ownership সম্পন্ন হয়েছে কি না দেখুন, তারপর আবার যাচাই করুন।";
      const { data: updated, error: updateError } = await serverClient.from("project_transfer_records")
        .update({
          status: nextStatus,
          error_detail: errorDetail,
          verified_at: found ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", transferId)
        .eq("status", record.status)
        .select(RECORD_COLUMNS)
        .maybeSingle();
      if (updateError || !updated) {
        await serverClient.from("project_transfer_events").delete().eq("id", eventId);
        if (updateError) console.error("Project transfer status could not be updated:", updateError.message);
        return json({ error: "রেকর্ডটি ইতিমধ্যে বদলেছে; তালিকাটি রিফ্রেশ করে দেখুন।" }, 409);
      }

      return json({ record: updated, verified: found });
    }

    if (body.action === "retry_verification") {
      const transferId = typeof body.transferId === "string" ? body.transferId : "";
      if (!transferId) return json({ error: "স্থানান্তরের রেকর্ড পাওয়া যায়নি।" }, 400);

      const { data: current, error: readError } = await serverClient
        .from("project_transfer_records").select("id,status").eq("id", transferId).maybeSingle();
      if (readError || !current) return json({ error: "স্থানান্তরের রেকর্ড পাওয়া যায়নি।" }, 404);

      const nextStatus = resolveProjectTransferStatus(current.status, "retry");
      if (!nextStatus) return json({ error: "এই রেকর্ডের অবস্থাটি আর পরিবর্তন করা যাবে না।" }, 409);

      const eventId = await saveTransferEvent(serverClient, transferId, user.id, "verification_retried");
      if (!eventId) return json({ error: "স্থানান্তরের ইতিহাস সংরক্ষণ করা যায়নি।" }, 500);

      const { data: updated, error: updateError } = await serverClient.from("project_transfer_records")
        .update({ status: nextStatus, error_detail: null, updated_at: new Date().toISOString() })
        .eq("id", transferId)
        .eq("status", current.status)
        .select(RECORD_COLUMNS)
        .maybeSingle();
      if (updateError || !updated) {
        await serverClient.from("project_transfer_events").delete().eq("id", eventId);
        if (updateError) console.error("Project transfer status could not be updated:", updateError.message);
        return json({ error: "রেকর্ডটি ইতিমধ্যে বদলেছে; তালিকাটি রিফ্রেশ করে দেখুন।" }, 409);
      }

      return json({ record: updated });
    }

    return json({ error: "এই কাজটি সমর্থিত নয়।" }, 400);
  } catch (error) {
    if (error instanceof Response) return json({ error: await error.text() }, error.status);
    console.error("Project transfer manager failed:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "স্থানান্তর প্যানেল চালানো যায়নি।" }, 500);
  }
});
