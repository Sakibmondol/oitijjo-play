import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CloudUpload, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { finishEpisodeUpload, invokeEpisodeR2 } from "@/lib/r2-episode-upload";
import { formatR2Bytes, getR2UploadValidationError } from "@/lib/r2-storage";

export type EpisodeUploadTarget = { season: number; episode: number; title: string; posterUrl: string; isPremium: boolean };

export function EpisodeR2Upload({ target, onClose, onComplete }: {
  target: EpisodeUploadTarget | null;
  onClose: () => void;
  onComplete: (movieId: string) => void;
}) {
  const [connections, setConnections] = useState<{ id: string; storage_name: string; is_enabled: boolean }[]>([]);
  const [loading, setLoading] = useState(false);
  const [connectionId, setConnectionId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const open = Boolean(target);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true); setError(""); setFile(null); setSessionId(""); setProgress(0);
    void invokeEpisodeR2({ action: "list-connections" }).then((result) => {
      if (!active) return;
      const enabled = (result.connections ?? []).filter((connection) => connection.is_enabled);
      setConnections(enabled);
      setConnectionId(enabled[0]?.id ?? "");
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "স্টোরেজ তালিকা আনা যায়নি।"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (!busy && !sessionId) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy, sessionId]);

  const upload = async () => {
    if (!target || !file || !connectionId || busy) return;
    const invalid = getR2UploadValidationError(file);
    if (invalid) { setError(invalid); return; }
    setBusy(true); setError("");
    const abort = new AbortController();
    controller.current = abort;
    let activeSession = sessionId;
    try {
      const initial = await invokeEpisodeR2(activeSession
        ? { action: "upload-refresh", sessionId: activeSession }
        : { action: "upload-start", connectionId, fileName: file.name, fileSize: file.size, fileLastModified: file.lastModified,
          contentType: file.type || "video/mp4", chunkSize: 64 * 1024 * 1024,
          title: target.title, description: "", posterUrl: target.posterUrl, isPremium: target.isPremium });
      activeSession = initial.sessionId ?? activeSession;
      if (!activeSession) throw new Error("আপলোড সেশন তৈরি হয়নি।");
      setSessionId(activeSession);
      const movieId = await finishEpisodeUpload(activeSession, file, initial, abort.signal, setProgress);
      setSessionId("");
      onComplete(movieId);
      toast.success("ভিডিও আপলোড হয়েছে। পর্বের পরিবর্তন রাখতে সিরিজ সেভ করুন।");
    } catch (cause) {
      const message = abort.signal.aborted ? "আপলোড থামানো হয়েছে। একই ফাইল দিয়ে চালিয়ে যেতে পারবেন।" : cause instanceof Error ? cause.message : "আপলোড করা যায়নি।";
      if (activeSession) await invokeEpisodeR2({ action: "upload-fail", sessionId: activeSession, error: message }).catch(() => {});
      setError(message);
    } finally { setBusy(false); controller.current = null; }
  };

  const cancel = async () => {
    if (busy) return;
    if (!sessionId) { onClose(); return; }
    setBusy(true);
    try {
      await invokeEpisodeR2({ action: "upload-cancel", sessionId });
      setSessionId(""); onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "আপলোড বাতিল করা যায়নি।"); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !busy && !sessionId) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg">
        <DialogHeader>
          <DialogTitle>পর্বের ভিডিও আপলোড</DialogTitle>
          <DialogDescription>{target?.title}</DialogDescription>
        </DialogHeader>
        {loading ? <LoaderCircle aria-label="স্টোরেজ লোড হচ্ছে" className="animate-spin text-muted-foreground" /> : <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">R2 স্টোরেজ</label>
            <Select value={connectionId} onValueChange={setConnectionId} disabled={busy || Boolean(sessionId)}>
              <SelectTrigger aria-label="পর্বের R2 স্টোরেজ"><SelectValue placeholder="স্টোরেজ বেছে নিন" /></SelectTrigger>
              <SelectContent>{connections.map((connection) => <SelectItem key={connection.id} value={connection.id}>{connection.storage_name}</SelectItem>)}</SelectContent>
            </Select>
            {!connections.length && <Link to="/admin/storage" className="text-xs text-primary underline">R2 স্টোরেজ যোগ করুন</Link>}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="episode-r2-file" className="text-xs font-medium">ভিডিও ফাইল</label>
            <Input id="episode-r2-file" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm,.mkv,.avi" disabled={busy || Boolean(sessionId)} onChange={(event) => {
              const selected = event.target.files?.[0] ?? null;
              const invalid = selected ? getR2UploadValidationError(selected) : null;
              setError(invalid ?? ""); setFile(invalid ? null : selected); setProgress(0);
            }} />
            {file && <p className="break-words text-xs text-muted-foreground">{file.name} · {formatR2Bytes(file.size)}</p>}
          </div>
          {(busy || sessionId || progress > 0) && <div className="space-y-2"><Progress value={progress} /><p role="status" className="text-xs text-muted-foreground">{progress}%{progress === 99 ? " · সংরক্ষণ হচ্ছে…" : ""}</p></div>}
          {error && <p role="alert" className="break-words text-xs text-destructive">{error}</p>}
          {error && !sessionId && <Link to="/admin/storage" className="block text-xs text-primary underline">স্টোরেজের আপলোড অনুমতি দেখুন</Link>}
        </div>}
        <DialogFooter className="gap-2">
          {busy ? <Button type="button" variant="outline" onClick={() => controller.current?.abort()} disabled={!controller.current || progress >= 99}><X size={14} /> থামান</Button>
            : <Button type="button" variant="outline" onClick={() => void cancel()}>{sessionId ? "আপলোড বাতিল করুন" : "এখন নয়"}</Button>}
          <Button type="button" disabled={loading || busy || !file || !connectionId} onClick={() => void upload()}>
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <CloudUpload size={16} />}
            {busy ? "আপলোড হচ্ছে…" : sessionId ? "আবার চালিয়ে যান" : "আপলোড করুন"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}