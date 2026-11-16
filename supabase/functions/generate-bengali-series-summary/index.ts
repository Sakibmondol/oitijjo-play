import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createResponsesCall } from "./responses.ts";
import { parseSummaryInput } from "./input.ts";
import { getLovableAiGatewayResponseHeaders } from "./run-id.ts";

const MODEL = "openai/gpt-6-astra";
const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";

const jsonResponse = (body: Record<string, unknown>, status = 200, runId?: string) => {
  const headers = getLovableAiGatewayResponseHeaders(undefined, {
    ...corsHeaders,
    "Content-Type": "application/json",
    ...(runId ? { "X-Lovable-AIG-Run-ID": runId } : {}),
  });
  return new Response(JSON.stringify(body), { status, headers });
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);

  const authorization = request.headers.get("Authorization") ?? "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!accessToken) return jsonResponse({ error: "অ্যাডমিন হিসেবে প্রবেশ করুন।" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!supabaseUrl || !supabaseAnonKey) return jsonResponse({ error: "অ্যাডমিন যাচাই করা যাচ্ছে না।" }, 500);

  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !user) return jsonResponse({ error: "আপনার সেশনটি মেয়াদোত্তীর্ণ। আবার প্রবেশ করুন।" }, 401);

  const { data: role } = await authClient
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (!role) return jsonResponse({ error: "শুধু অ্যাডমিন এই সুবিধা ব্যবহার করতে পারবেন।" }, 403);

  if (!apiKey) return jsonResponse({ error: "Lovable AI এখন কনফিগার করা নেই।" }, 500);

  let rawInput: unknown;
  try {
    rawInput = await request.json();
  } catch {
    return jsonResponse({ error: "সিরিজের তথ্য পড়া যায়নি।" }, 400);
  }
  const input = parseSummaryInput(rawInput);
  if (!input) return jsonResponse({ error: "সিরিজের তথ্য অসম্পূর্ণ বা নির্ধারিত সীমার বাইরে।" }, 400);

  const instructions = [
    "আপনি একটি বাংলা OTT প্ল্যাটফর্মের সম্পাদকীয় সহকারী।",
    "প্রদত্ত সিরিজের তথ্যের ভিত্তিতে স্বাভাবিক, আকর্ষণীয় এবং সংক্ষিপ্ত বাংলা সারাংশ লিখুন (২–৩টি বাক্য)।",
    "তথ্যে নেই এমন চরিত্র, ঘটনা, পুরস্কার বা গল্পের বিবরণ বানাবেন না; প্রয়োজন হলে কেবল দেওয়া শিরোনাম, জনরা ও এপিসোডের নাম ব্যবহার করুন।",
    "রেটিং বা প্রিমিয়াম স্ট্যাটাস নিয়ে প্রচারণামূলক দাবি করবেন না। কোনো ভূমিকা, শিরোনাম, উদ্ধৃতি বা ব্যাখ্যা ছাড়া শুধু সারাংশ দিন।",
  ].join(" ");
  const messages = [{ role: "user" as const, content: JSON.stringify(input) }];

  try {
    const { result, gateway } = createResponsesCall(request, { baseURL: GATEWAY_URL, apiKey, model: MODEL }, messages, instructions);
    const summary = (await result.text).trim();
    const runId = await gateway.waitForRunId();
    if (!summary) return jsonResponse({ error: "Lovable AI কোনো সারাংশ ফেরত দেয়নি।" }, 502, runId);
    return jsonResponse({ summary }, 200, runId);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return jsonResponse({ error: "অনুরোধটি বন্ধ করা হয়েছে।" }, 499);
    const gatewayError = error as { status?: unknown; statusCode?: unknown; message?: unknown };
    const status = typeof gatewayError.status === "number" ? gatewayError.status : gatewayError.statusCode;
    const validStatus = typeof status === "number" && status >= 400 && status <= 599 ? status : 500;
    const message = typeof gatewayError.message === "string" && gatewayError.message.trim()
      ? gatewayError.message
      : "Lovable AI দিয়ে সারাংশ তৈরি করা যায়নি।";
    return jsonResponse({ error: message }, validStatus);
  }
});