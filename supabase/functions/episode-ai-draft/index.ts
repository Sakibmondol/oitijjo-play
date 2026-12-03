import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { GatewayError, streamResponse } from "npm:@lovable.dev/ai-gateway@0.1.21";
import type {} from "../_shared/ai-gateway/models.d.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Frame = z.string().startsWith("data:image/jpeg;base64,").max(400_000);
const Body = z.object({
  seriesTitle: z.string().trim().max(200).default(""),
  seasonTitle: z.string().trim().max(100).default(""),
  videos: z.array(z.object({
    index: z.number().int().min(0).max(199),
    fileName: z.string().trim().min(1).max(300),
    durationSeconds: z.number().min(0).max(100_000),
    frames: z.array(Frame).min(1).max(4),
  })).min(1).max(6),
});

const schema = {
  type: "object", additionalProperties: false, required: ["episodes"],
  properties: {
    episodes: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["index", "episodeNumber", "title", "description", "bestFrame"],
        properties: {
          index: { type: "integer" },
          episodeNumber: { type: ["integer", "null"] },
          title: { type: "string" },
          description: { type: "string" },
          bestFrame: { type: "integer" },
        },
      },
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "এই অনুরোধটি গ্রহণ করা যাচ্ছে না।" }, 405);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "অ্যাডমিন হিসেবে প্রবেশ করুন।" }, 401);
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false },
  });
  const { data: { user } } = await client.auth.getUser(token);
  if (!user) return json({ error: "সেশন মেয়াদোত্তীর্ণ। আবার প্রবেশ করুন।" }, 401);
  const { data: role } = await client.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!role) return json({ error: "শুধু অ্যাডমিন এই সুবিধা ব্যবহার করতে পারবেন।" }, 403);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "ভিডিওর তথ্য অসম্পূর্ণ বা সীমার বাইরে।" }, 400);
  const { seriesTitle, seasonTitle, videos } = parsed.data;

  const content: ({ type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "low" })[] = [];
  content.push({ type: "input_text", text: `সিরিজ: ${seriesTitle || "অজানা"}; সিজন: ${seasonTitle || "অজানা"}` });
  for (const v of videos) {
    content.push({ type: "input_text", text: `ভিডিও index=${v.index}, ফাইলের নাম="${v.fileName}", দৈর্ঘ্য=${Math.round(v.durationSeconds)} সেকেন্ড, ফ্রেম সংখ্যা=${v.frames.length} (0 থেকে গণনা):` });
    for (const f of v.frames) content.push({ type: "input_image", image_url: f, detail: "low" });
  }

  const instructions = [
    "আপনি একটি বাংলা OTT প্ল্যাটফর্মের সম্পাদক। প্রতিটি ভিডিওর জন্য একটি পর্বের খসড়া দিন।",
    "episodeNumber: ফাইলের নাম বা ফ্রেমের লেখা থেকে পর্ব নম্বর বের করুন (যেমন E05, Ep 5, পর্ব ৫, Episode-05)। নিশ্চিত না হলে null দিন।",
    "title: সংক্ষিপ্ত বাংলা পর্বের নাম (যেমন 'পর্ব ৫' বা দৃশ্য দেখে ছোট শিরোনাম)।",
    "description: ফ্রেমে যা সত্যিই দেখা যায় তার ভিত্তিতে ১–২ বাক্যের বাংলা বিবরণ। চরিত্রের নাম বা গল্প বানাবেন না।",
    "bestFrame: থাম্বনেইলের জন্য সবচেয়ে পরিষ্কার, আকর্ষণীয় ফ্রেমের index (কালো/ঝাপসা/লেখাভর্তি ফ্রেম নয়)।",
    "প্রতিটি দেওয়া ভিডিওর index একবার করে ফেরত দিন।",
  ].join(" ");

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6.1-sol",
      instructions,
      input: [{ role: "user", content }],
      text: { format: { type: "json_schema", name: "episode_drafts", schema, strict: true } },
      reasoning: { effort: "low" },
    });
    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    const result = JSON.parse(text) as { episodes: { index: number; episodeNumber: number | null; title: string; description: string; bestFrame: number }[] };
    return json({ episodes: result.episodes });
  } catch (error) {
    if (error instanceof GatewayError) {
      const status = error.httpStatus ?? 502;
      const message = status === 402 ? "AI ক্রেডিট শেষ। ক্রেডিট যোগ করে আবার চেষ্টা করুন।"
        : status === 429 ? "AI এখন ব্যস্ত, একটু পরে আবার চেষ্টা করুন।" : "AI দিয়ে খসড়া তৈরি করা যায়নি।";
      console.error("gateway", error.code, error.ids);
      return json({ error: message }, status >= 400 && status < 600 ? status : 502);
    }
    console.error(error);
    return json({ error: "AI-এর উত্তর পড়া যায়নি।" }, 502);
  }
});
