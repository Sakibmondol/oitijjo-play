import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as supabaseCorsHeaders } from "npm:@supabase/supabase-js@2/cors";

const corsHeaders = {
  ...supabaseCorsHeaders,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (data: Record<string, unknown>, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...corsHeaders, "Cache-Control": "no-store", "Content-Type": "application/json" },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);

  try {
    const authorization = request.headers.get("Authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!token || !url || !anonKey || !serviceKey) return json({ error: "অ্যাডমিন সেশন যাচাই করা যায়নি।" }, 401);

    const authClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) return json({ error: "অ্যাডমিন সেশন মেয়াদোত্তীর্ণ; আবার প্রবেশ করুন।" }, 401);
    const { data: role, error: roleError } = await authClient.from("user_roles")
      .select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
    if (roleError || !role) return json({ error: "আর্নিংস রিপোর্ট দেখতে অ্যাডমিন অনুমতি প্রয়োজন।" }, 403);

    const serverClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const payments: Array<{
      id: string; user_id: string; plan_id: string; amount: number; status: string;
      bkash_trx_id: string; bkash_number: string; created_at: string;
    }> = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await serverClient.from("payments")
        .select("id,user_id,plan_id,amount,status,bkash_trx_id,bkash_number,created_at")
        .order("created_at", { ascending: false }).range(offset, offset + 999);
      if (error) return json({ error: "পেমেন্টের তথ্য আনা যায়নি।", details: error.message }, 500);
      payments.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }

    const userIds = [...new Set(payments.map((payment) => payment.user_id))];
    const planIds = [...new Set(payments.map((payment) => payment.plan_id))];
    const profiles = new Map<string, string>();
    for (let offset = 0; offset < userIds.length; offset += 200) {
      const { data, error } = await serverClient.from("profiles").select("user_id,display_name").in("user_id", userIds.slice(offset, offset + 200));
      if (error) return json({ error: "ইউজারের নাম আনা যায়নি।", details: error.message }, 500);
      for (const profile of data ?? []) profiles.set(profile.user_id, profile.display_name?.trim() || "ইউজার");
    }
    const planNames = new Map<string, string>();
    if (planIds.length) {
      const { data, error } = await serverClient.from("subscription_plans").select("id,name_bn").in("id", planIds);
      if (error) return json({ error: "প্ল্যানের তথ্য আনা যায়নি।", details: error.message }, 500);
      for (const plan of data ?? []) planNames.set(plan.id, plan.name_bn);
    }

    const now = new Date().toISOString();
    const activeUserIds = new Set<string>();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await serverClient.from("user_subscriptions")
        .select("user_id").eq("is_active", true).lte("starts_at", now).gt("expires_at", now)
        .range(offset, offset + 999);
      if (error) return json({ error: "সক্রিয় সাবস্ক্রিপশনের সংখ্যা আনা যায়নি।", details: error.message }, 500);
      for (const subscription of data ?? []) activeUserIds.add(subscription.user_id);
      if (!data || data.length < 1000) break;
    }

    return json({
      generatedAt: now,
      activeSubscribers: activeUserIds.size,
      payments: payments.map((payment) => ({
        id: payment.id,
        userName: profiles.get(payment.user_id) ?? "ইউজার",
        planName: planNames.get(payment.plan_id) ?? "অজানা প্ল্যান",
        amount: Number(payment.amount),
        status: payment.status,
        transactionId: payment.bkash_trx_id,
        paymentNumber: payment.bkash_number,
        createdAt: payment.created_at,
      })),
    });
  } catch (error) {
    console.error("Admin earnings report failed:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "আর্নিংস রিপোর্ট তৈরি করা যায়নি।" }, 500);
  }
});