import { FunctionsHttpError } from "@supabase/supabase-js";
import { adminAuth } from "@/lib/admin-auth";
import { formatR2FunctionError, getR2UploadValidationError } from "@/lib/r2-storage";
import { getR2PartRanges, getR2UploadedBytes } from "@/lib/r2-upload";

export type UploadPart = { partNumber: number; etag: string; size: number };
export type EpisodeUploadResult = {
  connections?: { id: string; storage_name: string; is_enabled: boolean }[];
  sessionId?: string;
  chunkSize?: number;
  uploadedParts?: UploadPart[];
  partUrls?: { partNumber: number; url: string }[];
  movie?: { id: string };
  completed?: boolean;
  error?: string;
  status?: number;
  details?: string;
  requiredPermission?: string;
};

export async function invokeEpisodeR2(body: Record<string, unknown>): Promise<EpisodeUploadResult> {
  const { data: { session } } = await adminAuth.auth.getSession();
  if (!session) throw new Error("অ্যাডমিন হিসেবে আবার লগইন করুন।");
  const { data, error } = await adminAuth.functions.invoke("r2-storage-manager", {
    body, headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error instanceof FunctionsHttpError) {
    const payload = await error.context.json().catch(() => null);
    throw new Error(payload ? formatR2FunctionError(payload) : error.message);
  }
  if (error) throw error;
  if (!data) throw new Error("স্টোরেজ থেকে উত্তর পাওয়া যায়নি।");
  if (data.error) throw new Error(formatR2FunctionError(data));
  return data as EpisodeUploadResult;
}

export function putEpisodePart(url: string, blob: Blob, progress: (bytes: number) => void, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => { xhr.abort(); reject(new DOMException("Upload cancelled", "AbortError")); };
    if (signal.aborted) { abort(); return; }
    signal.addEventListener("abort", abort, { once: true });
    const cleanup = () => signal.removeEventListener("abort", abort);
    xhr.open("PUT", url);
    xhr.timeout = 10 * 60 * 1000;
    xhr.setRequestHeader("Content-Type", blob.type || "application/octet-stream");
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) progress(event.loaded); };
    xhr.onload = () => {
      cleanup();
      const etag = xhr.getResponseHeader("ETag")?.replace(/^"|"$/g, "");
      if (xhr.status < 200 || xhr.status >= 300) reject(new Error(`ভিডিও পাঠানো যায়নি (${xhr.status})। R2 অনুমতি পরীক্ষা করুন।`));
      else if (!etag) reject(new Error("R2 থেকে ETag পাওয়া যায়নি। স্টোরেজের আপলোড অনুমতি যোগ করুন।"));
      else resolve(etag);
    };
    xhr.onerror = xhr.ontimeout = () => { cleanup(); reject(new Error("ভিডিও পাঠানো যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।")); };
    xhr.onabort = () => { cleanup(); reject(new DOMException("Upload cancelled", "AbortError")); };
    xhr.send(blob);
  });
}

type UploadDependencies = {
  invoke: (body: Record<string, unknown>) => Promise<EpisodeUploadResult>;
  put: typeof putEpisodePart;
};

// Only a server-confirmed completed catalog item can become an episode source.
export async function finishEpisodeUpload(
  sessionId: string, file: File, initial: EpisodeUploadResult,
  signal: AbortSignal, progress: (percent: number) => void,
  deps: UploadDependencies = { invoke: invokeEpisodeR2, put: putEpisodePart },
): Promise<string> {
  const validation = getR2UploadValidationError(file);
  if (validation) throw new Error(validation);
  const completedParts = [...(initial.uploadedParts ?? [])];
  const urls = new Map(initial.partUrls?.map((part) => [part.partNumber, part.url]));
  for (const range of getR2PartRanges(file.size, initial.chunkSize ?? 64 * 1024 * 1024)) {
    if (signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
    if (completedParts.some((part) => part.partNumber === range.partNumber)) continue;
    const url = urls.get(range.partNumber);
    if (!url) throw new Error("ভিডিও অংশের লিংক পাওয়া যায়নি। আবার চেষ্টা করুন।");
    const blob = file.slice(range.start, range.end, file.type || "video/mp4");
    const etag = await deps.put(url, blob, (loaded) => progress(Math.min(99, Math.round((getR2UploadedBytes(completedParts) + loaded) / file.size * 100))), signal);
    if (signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
    const part = { partNumber: range.partNumber, etag, size: blob.size };
    await deps.invoke({ action: "upload-part-saved", sessionId, ...part });
    completedParts.push(part);
    progress(Math.min(99, Math.round(getR2UploadedBytes(completedParts) / file.size * 100)));
  }
  if (signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
  const result = await deps.invoke({ action: "upload-complete", sessionId });
  if (!result.completed || !result.movie?.id) throw new Error("আপলোড করা ভিডিও সংরক্ষণের নিশ্চিত উত্তর পাওয়া যায়নি।");
  progress(100);
  return result.movie.id;
}