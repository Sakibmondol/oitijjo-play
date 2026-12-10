import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as baseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { resolveProjectTransferStatus } from "../_shared/projectTransferState.ts";

const corsHeaders = {
  ...baseCorsHeaders,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Cache-Control": "no-store", "Content-Type": "application/json" },
});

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
        .select("id,project_name,project_id,destination_email,status,created_at,updated_at")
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
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinationEmail);
      if (!projectName || projectName.length > 160 || projectId.length > 120 || !validEmail || destinationEmail.length > 320) {
        return json({ error: "প্রজেক্টের নাম ও সঠিক গন্তব্য ইমেইল দিন।" }, 400);
      }

      const { data: record, error: createError } = await serverClient
        .from("project_transfer_records")
        .insert({
          project_name: projectName,
          project_id: projectId || null,
          destination_email: destinationEmail,
          created_by: user.id,
        })
        .select("id,project_name,project_id,destination_email,status,created_at,updated_at")
        .single();
      if (createError || !record) {
        console.error("Project transfer record could not be created:", createError?.message);
        return json({ error: "স্থানান্তরের রেকর্ড সংরক্ষণ করা যায়নি।" }, 500);
      }

      const { error: eventError } = await serverClient.from("project_transfer_events").insert({
        transfer_id: record.id,
        actor_id: user.id,
        event_type: "created",
      });
      if (eventError) {
        await serverClient.from("project_transfer_records").delete().eq("id", record.id);
        console.error("Project transfer event could not be saved:", eventError.message);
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
      const { data: event, error: eventError } = await serverClient.from("project_transfer_events")
        .insert({ transfer_id: transferId, actor_id: user.id, event_type: eventType })
        .select("id").single();
      if (eventError || !event) {
        console.error("Project transfer event could not be saved:", eventError?.message);
        return json({ error: "স্থানান্তরের ইতিহাস সংরক্ষণ করা যায়নি।" }, 500);
      }

      const { data: updated, error: updateError } = await serverClient.from("project_transfer_records")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", transferId)
        .eq("status", current.status)
        .select("id,project_name,project_id,destination_email,status,created_at,updated_at")
        .maybeSingle();
      if (updateError || !updated) {
        await serverClient.from("project_transfer_events").delete().eq("id", event.id);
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