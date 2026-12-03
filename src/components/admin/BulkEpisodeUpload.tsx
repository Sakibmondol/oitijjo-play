import { useEffect, useRef, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { CheckCircle2, LoaderCircle, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminAuth } from "@/lib/admin-auth";
import { finishEpisodeUpload, invokeEpisodeR2 } from "@/lib/r2-episode-upload";
import { formatR2Bytes, getR2UploadValidationError } from "@/lib/r2-storage";
import { episodeNumberFromFileName, formatEpisodeDuration, orderDrafts } from "@/lib/bulk-episode-draft";

export type ApprovedEpisode = { episodeNumber: number; title: string; duration: string; thumbnail: string; r2MovieId: string; isPremium: boolean };

type Row = {
  fileIndex: number; file: File; frames: string[]; durationSeconds: number;
  episodeNumber: string; title: string; description: string; bestFrame: number;
  status: "draft" | "uploading" | "done" | "error"; progress: number; error: string; r2MovieId?: string; thumbnail?: string;
};

const FRAME_POINTS = [0.12, 0.33, 0.55, 0.78];

/** Grabs a few small JPEG frames from a local video file so AI can look at it without uploading the video. */
async function extractFrames(file: File): Promise<{ frames: string[]; duration: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true; video.preload = "auto"; video.src = url; video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("এই ভিডিওটি ব্রাউজারে খোলা যায়নি।"));
    });
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const canvas = document.createElement("canvas");
    const frames: string[] = [];
    for (const point of FRAME_POINTS) {
      await new Promise<void>((resolve) => { video.onseeked = () => resolve(); video.currentTime = Math.max(0.5, duration * point); });
      const scale = Math.min(1, 512 / (video.videoWidth || 512));
      canvas.width = Math.round((video.videoWidth || 512) * scale);
      canvas.height = Math.round((video.videoHeight || 288) * scale);
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL("image/jpeg", 0.72));
    }
    return { frames, duration };
  } finally { URL.revokeObjectURL(url); video.removeAttribute("src"); }
}

async function requestDrafts(body: Record<string, unknown>) {
  const { data: { session } } = await adminAuth.auth.getSession();
  if (!session) throw new Error("অ্যাডমিন হিসেবে আবার লগইন করুন।");
  const { data, error } = await adminAuth.functions.invoke("episode-ai-draft", { body, headers: { Authorization: `Bearer ${session.access_token}` } });
  if (error instanceof FunctionsHttpError) {
    const payload = await error.context.json().catch(() => null);
    throw new Error(payload?.error ?? "AI খসড়া তৈরি করা যায়নি।");
  }
  if (error) throw error;
  return (data?.episodes ?? []) as { index: number; episodeNumber: number | null; title: string; description: string; bestFrame: number }[];
}

async function uploadFrame(dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  const path = `posters/episodes/${crypto.randomUUID()}.jpg`;
  const { error } = await adminAuth.storage.from("images").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(`থাম্বনেইল আপলোড হয়নি: ${error.message}`);
  return adminAuth.storage.from("images").getPublicUrl(path).data.publicUrl;
}

export function BulkEpisodeUpload({ open, seriesTitle, seasonTitle, isPremium, onClose, onApproved }: {
  open: boolean; seriesTitle: string; seasonTitle: string; isPremium: boolean;
  onClose: () => void; onApproved: (episodes: ApprovedEpisode[]) => void;
}) {
  const [connections, setConnections] = useState<{ id: string; storage_name: string }[]>([]);
  const [connectionId, setConnectionId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [phase, setPhase] = useState<"pick" | "analyzing" | "review" | "uploading">("pick");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setRows([]); setPhase("pick"); setError(""); setNote("");
    void invokeEpisodeR2({ action: "list-connections" }).then((r) => {
      const enabled = (r.connections ?? []).filter((c) => c.is_enabled);
      setConnections(enabled); setConnectionId(enabled[0]?.id ?? "");
    }).catch((e) => setError(e instanceof Error ? e.message : "স্টোরেজ তালিকা আনা যায়নি।"));
  }, [open]);

  const update = (fileIndex: number, patch: Partial<Row>) => setRows((cur) => cur.map((r) => r.fileIndex === fileIndex ? { ...r, ...patch } : r));

  const analyze = async (files: File[]) => {
    const valid = files.filter((f) => !getR2UploadValidationError(f));
    if (valid.length < files.length) toast.error("কিছু ফাইল ভিডিও নয় বা সীমার বাইরে, সেগুলো বাদ দেওয়া হয়েছে।");
    if (!valid.length) return;
    setPhase("analyzing"); setError("");
    const prepared: Row[] = [];
    try {
      for (const [i, file] of valid.entries()) {
        setNote(`ভিডিও দেখা হচ্ছে ${i + 1}/${valid.length}…`);
        const { frames, duration } = await extractFrames(file);
        const guess = episodeNumberFromFileName(file.name);
        prepared.push({ fileIndex: i, file, frames, durationSeconds: duration, episodeNumber: guess ? String(guess) : "", title: guess ? `পর্ব ${guess}` : "", description: "", bestFrame: 1, status: "draft", progress: 0, error: "" });
      }
      for (let start = 0; start < prepared.length; start += 3) {
        setNote(`AI খসড়া লিখছে ${Math.min(start + 3, prepared.length)}/${prepared.length}…`);
        const batch = prepared.slice(start, start + 3);
        const drafts = await requestDrafts({ seriesTitle, seasonTitle, videos: batch.map((r) => ({ index: r.fileIndex, fileName: r.file.name, durationSeconds: r.durationSeconds, frames: r.frames })) });
        for (const d of drafts) {
          const row = prepared.find((r) => r.fileIndex === d.index);
          if (!row) continue;
          if (d.episodeNumber && d.episodeNumber > 0) row.episodeNumber = String(d.episodeNumber);
          row.title = d.title.trim() || row.title;
          row.description = d.description.trim();
          if (d.bestFrame >= 0 && d.bestFrame < row.frames.length) row.bestFrame = d.bestFrame;
        }
      }
    } catch (e) {
      setError(e instanceof Error ? `${e.message} — চাইলে নিজে লিখে নিতে পারেন।` : "AI খসড়া তৈরি করা যায়নি।");
    }
    let next = prepared.length;
    const ordered = orderDrafts(prepared.map((r) => ({ ...r, episodeNumber: r.episodeNumber ? Number(r.episodeNumber) : null })))
      .map((r) => ({ ...r, episodeNumber: String(r.episodeNumber ?? ++next) }));
    setRows(ordered.map((r) => ({ ...r, title: r.title || `পর্ব ${r.episodeNumber}` })));
    setNote(""); setPhase(prepared.length ? "review" : "pick");
  };

  const approve = async () => {
    const missing = rows.find((r) => !Number(r.episodeNumber) || !r.title.trim());
    if (missing) { setError("প্রতিটি পর্বের নম্বর ও নাম দিন।"); return; }
    if (!connectionId) { setError("R2 স্টোরেজ বেছে নিন।"); return; }
    setPhase("uploading"); setError("");
    const controller = new AbortController(); abort.current = controller;
    const approved: ApprovedEpisode[] = [];
    for (const row of rows) {
      if (row.status === "done" && row.r2MovieId) { approved.push({ episodeNumber: Number(row.episodeNumber), title: row.title.trim(), duration: formatEpisodeDuration(row.durationSeconds), thumbnail: row.thumbnail ?? "", r2MovieId: row.r2MovieId, isPremium }); continue; }
      if (controller.signal.aborted) break;
      update(row.fileIndex, { status: "uploading", error: "", progress: 0 });
      let sessionId = "";
      try {
        const thumbnail = row.thumbnail || await uploadFrame(row.frames[row.bestFrame]);
        update(row.fileIndex, { thumbnail });
        const fullTitle = `${seriesTitle || "সিরিজ"} · ${seasonTitle} · ${row.title.trim()}`;
        const initial = await invokeEpisodeR2({ action: "upload-start", connectionId, fileName: row.file.name, fileSize: row.file.size, fileLastModified: row.file.lastModified,
          contentType: row.file.type || "video/mp4", chunkSize: 64 * 1024 * 1024, title: fullTitle, description: row.description.trim(), posterUrl: thumbnail, isPremium });
        sessionId = initial.sessionId ?? "";
        if (!sessionId) throw new Error("আপলোড সেশন তৈরি হয়নি।");
        const movieId = await finishEpisodeUpload(sessionId, row.file, initial, controller.signal, (p) => update(row.fileIndex, { progress: p }));
        update(row.fileIndex, { status: "done", r2MovieId: movieId, progress: 100 });
        approved.push({ episodeNumber: Number(row.episodeNumber), title: row.title.trim(), duration: formatEpisodeDuration(row.durationSeconds), thumbnail, r2MovieId: movieId, isPremium });
      } catch (e) {
        const message = controller.signal.aborted ? "থামানো হয়েছে।" : e instanceof Error ? e.message : "আপলোড হয়নি।";
        if (sessionId) await invokeEpisodeR2({ action: "upload-cancel", sessionId }).catch(() => {});
        update(row.fileIndex, { status: "error", error: message });
      }
    }
    abort.current = null;
    if (approved.length) {
      onApproved(approved);
      toast.success(`${approved.length}টি পর্ব যোগ হয়েছে। রাখতে সিরিজ সেভ করুন।`);
    }
    if (approved.length === rows.length) onClose(); else setPhase("review");
  };

  const busy = phase === "analyzing" || phase === "uploading";

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto rounded-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles size={18} className="text-primary" /> একসাথে অনেক পর্ব আপলোড</DialogTitle>
          <DialogDescription>{seriesTitle || "সিরিজ"} · {seasonTitle} — AI ভিডিও দেখে পর্ব নম্বর, নাম, বিবরণ ও থাম্বনেইলের খসড়া বানাবে। আপনি দেখে অনুমোদন দিলে তবেই আপলোড হবে।</DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">R2 স্টোরেজ</label>
          <Select value={connectionId} onValueChange={setConnectionId} disabled={busy}>
            <SelectTrigger aria-label="পর্বগুলোর R2 স্টোরেজ"><SelectValue placeholder="স্টোরেজ বেছে নিন" /></SelectTrigger>
            <SelectContent>{connections.map((c) => <SelectItem key={c.id} value={c.id}>{c.storage_name}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        {phase === "pick" && <div className="space-y-1.5">
          <label htmlFor="bulk-episode-files" className="text-xs font-medium">সব পর্বের ভিডিও একসাথে বেছে নিন</label>
          <Input id="bulk-episode-files" type="file" multiple accept="video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm,.mkv" onChange={(e) => void analyze(Array.from(e.target.files ?? []))} />
        </div>}

        {phase === "analyzing" && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="animate-spin" size={16} /> {note}</p>}

        {(phase === "review" || phase === "uploading") && <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.fileIndex} className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3">
              <p className="break-all text-[11px] text-muted-foreground">{row.file.name} · {formatR2Bytes(row.file.size)}{row.durationSeconds ? ` · ${formatEpisodeDuration(row.durationSeconds)}` : ""}</p>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={`${row.title} থাম্বনেইল`}>
                {row.frames.map((frame, i) => (
                  <button key={i} type="button" role="radio" aria-checked={row.bestFrame === i} aria-label={`দৃশ্য ${i + 1}`} disabled={busy || row.status === "done"}
                    onClick={() => update(row.fileIndex, { bestFrame: i, thumbnail: undefined })}
                    className={`relative aspect-video overflow-hidden rounded border-2 ${row.bestFrame === i ? "border-primary" : "border-transparent opacity-60"}`}>
                    <img src={frame} alt="" className="h-full w-full object-cover" />
                    {row.bestFrame === i && <CheckCircle2 size={14} className="absolute right-1 top-1 text-primary" />}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-[4.5rem_1fr] gap-2">
                <Input aria-label="পর্ব নম্বর" type="number" min={1} value={row.episodeNumber} disabled={busy || row.status === "done"} onChange={(e) => update(row.fileIndex, { episodeNumber: e.target.value })} />
                <Input aria-label="পর্বের নাম" value={row.title} disabled={busy || row.status === "done"} onChange={(e) => update(row.fileIndex, { title: e.target.value })} />
              </div>
              <Textarea aria-label="পর্বের বিবরণ" rows={2} value={row.description} placeholder="পর্বের বিবরণ" disabled={busy || row.status === "done"} onChange={(e) => update(row.fileIndex, { description: e.target.value })} />
              {row.status === "uploading" && <Progress value={row.progress} />}
              {row.status === "done" && <p className="text-xs text-green-500">আপলোড সম্পন্ন</p>}
              {row.status === "error" && <p role="alert" className="text-xs text-destructive">{row.error}</p>}
              {phase === "review" && row.status !== "done" && <button type="button" className="text-[11px] text-destructive underline" onClick={() => setRows((cur) => cur.filter((r) => r.fileIndex !== row.fileIndex))}>এই ভিডিও বাদ দিন</button>}
            </div>
          ))}
        </div>}

        {error && <p role="alert" className="break-words text-xs text-destructive">{error}</p>}

        <DialogFooter className="gap-2">
          {phase === "uploading"
            ? <Button type="button" variant="outline" onClick={() => abort.current?.abort()}><X size={14} /> থামান</Button>
            : <Button type="button" variant="outline" disabled={busy} onClick={onClose}>বন্ধ করুন</Button>}
          {phase === "review" && <Button type="button" disabled={!rows.length || !connectionId} onClick={() => void approve()}>
            <CheckCircle2 size={16} /> অনুমোদন দিয়ে আপলোড করুন
          </Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
