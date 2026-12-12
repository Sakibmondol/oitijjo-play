import { PosterUpload } from "@/components/admin/PosterUpload";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Activity, Archive, ChevronRight, CloudUpload, ExternalLink, FileVideo2, HardDrive, KeyRound, LoaderCircle, Pencil, Plus, RefreshCw, ShieldAlert, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { R2AdminSidebar } from "@/components/admin/R2AdminSidebar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { adminAuth } from "@/lib/admin-auth";
import { formatR2Bytes, formatR2FunctionError, getR2ReferenceRemainingBytes, getR2UploadValidationError, R2_REFERENCE_STORAGE_BYTES } from "@/lib/r2-storage";
import { getR2PartRanges, getR2UploadedBytes } from "@/lib/r2-upload";

type Connection = {
  id: string; storage_name: string; account_id: string; bucket_name: string; endpoint_url: string;
  is_enabled: boolean; priority: number; connection_status: "healthy" | "unhealthy" | "untested";
  cloudflareSlot: number;
  hasCloudflareApiToken?: boolean;
  last_tested_at: string | null; usage_bytes: number | null; object_count: number | null;
  usage_checked_at: string | null; created_at: string; archived_at: string | null;
};
type Part = { partNumber: number; etag: string; size: number };
type UploadSession = {
  id: string; storage_connection_id: string; movie_id: string | null; multipart_upload_id: string | null;
  object_key: string; file_name: string; content_type: string; file_size: number; chunk_size: number;
  file_last_modified: number;
  upload_status: string; uploaded_parts: Part[]; last_error: string | null; created_at: string;
  movie_title: string; movie_description: string; poster_url: string; is_premium: boolean;
};
type HistoryRow = {
  id: string; session_id: string | null; storage_connection_id: string; movie_id: string | null;
  status: string; error_message: string | null; file_size: number; started_at: string; completed_at: string | null;
};
type Movie = {
  id: string; title: string; description: string; poster_url: string; storage_connection_id: string;
  bucket_name: string; object_key: string; file_size: number; file_type: string; upload_status: string;
  is_premium: boolean; genre: string | null; uploaded_at: string;
};
type PartUrl = { partNumber: number; start: number; end: number; url: string };
type BucketFile = { key: string; size: number; lastModified: string | null };
type ApiResult = {
  connections?: Connection[]; connection?: Connection; sessions?: UploadSession[];
  cloudflareSlots?: number[];
  legacyStorageAvailable?: boolean; imported?: boolean;
  history?: HistoryRow[]; movies?: Movie[]; healthy?: boolean; health?: string;
  bucketUsageBytes?: number | null; bucketObjectCount?: number | null; lastCheckedAt?: string;
  partUrls?: PartUrl[]; uploadedParts?: Part[]; sessionId?: string; key?: string;
  id?: string;
  chunkSize?: number; uploadAllowed?: boolean; filesError?: { status?: number; details?: string };
  completed?: boolean; archived?: boolean; movieCount?: number; files?: BucketFile[];
  isTruncated?: boolean; metricsError?: { status?: number; details?: string }; corsError?: { status?: number; details?: string };
  error?: string; details?: string; status?: number; requiredPermission?: string;
  url?: string; expiresIn?: number;
};

const FUNCTION_NAME = "r2-storage-manager";
const PART_SIZE = 64 * 1024 * 1024;
const emptyOverview = (): ApiResult => ({ uploadAllowed: false });
const STORAGE_NAV_EVENT = "r2-storage-connections-updated";
const emptyDraft = { id: "", storageName: "", accountId: "", bucketName: "", endpointUrl: "", accessKeyId: "", secretAccessKey: "", cloudflareApiToken: "", hasCloudflareApiToken: false, clearCloudflareApiToken: false, cloudflareSlot: "0", priority: "0", isEnabled: true };

async function invokeManager(body: Record<string, unknown>): Promise<ApiResult> {
  const { data: { session } } = await adminAuth.auth.getSession();
  if (!session?.access_token) throw new Error("অ্যাডমিন সেশন পাওয়া যায়নি। আবার প্রবেশ করুন।");
  const { data, error } = await adminAuth.functions.invoke(FUNCTION_NAME, { body, headers: { Authorization: `Bearer ${session.access_token}` } });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const text = await error.context.text().catch(() => "");
      try {
        const payload = JSON.parse(text) as ApiResult;
        const message = formatR2FunctionError(payload);
        if (message) throw new Error(message);
      } catch (parseError) {
        if (parseError instanceof Error && parseError.message !== "Unexpected end of JSON input") throw parseError;
      }
    }
    throw new Error(error.message || "অনুরোধটি সম্পন্ন হয়নি।");
  }
  const result = data as ApiResult | null;
  if (!result) throw new Error("স্টোরেজ থেকে কোনো তথ্য পাওয়া যায়নি।");
  if (result.error) throw new Error(formatR2FunctionError(result));
  return result;
}

function putPart(url: string, blob: Blob, onProgress: (loaded: number) => void, register: (xhr: XMLHttpRequest | null) => void) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    register(xhr);
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", blob.type || "application/octet-stream");
    xhr.upload.addEventListener("progress", (event) => { if (event.lengthComputable) onProgress(event.loaded); });
    xhr.addEventListener("load", () => {
      register(null);
      if (xhr.status < 200 || xhr.status >= 300) { reject(new Error(`ভিডিও অংশ পাঠানো যায়নি (${xhr.status}); bucket CORS ও R2-তে PUT অনুমতি পরীক্ষা করুন।`)); return; }
      const etag = xhr.getResponseHeader("ETag")?.replace(/^"|"$/g, "");
      if (!etag) { reject(new Error("R2 থেকে অংশটির ETag পাওয়া যায়নি। CORS-এ ETag expose করার নিয়ম যোগ করুন।")); return; }
      resolve(etag);
    });
    xhr.addEventListener("error", () => { register(null); reject(new Error("R2-তে ভিডিও পাঠানো যায়নি। নেটওয়ার্ক ও bucket CORS পরীক্ষা করুন।")); });
    xhr.send(blob);
  });
}

const AdminR2Storage = () => {
  const { connectionId: routeConnectionId } = useParams();
  const navigate = useNavigate();
  const { isAdmin, checking } = useAdminAuth();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [cloudflareSlots, setCloudflareSlots] = useState<number[]>([]);
  const [legacyStorageAvailable, setLegacyStorageAvailable] = useState(false);
  const [sessions, setSessions] = useState<UploadSession[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [overview, setOverview] = useState<ApiResult>(emptyOverview);
  const [activeId, setActiveId] = useState(routeConnectionId ?? "");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [connectionDialog, setConnectionDialog] = useState(false);
  const [catalogFile, setCatalogFile] = useState<BucketFile | null>(null);
  const [catalogTitle, setCatalogTitle] = useState("");
  const [catalogDescription, setCatalogDescription] = useState("");
  const [catalogPosterUrl, setCatalogPosterUrl] = useState("");
  const [catalogPremium, setCatalogPremium] = useState(false);
  const [catalogGenre, setCatalogGenre] = useState("");
  const [editingMovie, setEditingMovie] = useState<Movie | null>(null);
  const [movieDraft, setMovieDraft] = useState({ title: "", description: "", posterUrl: "", isPremium: false, genre: "" });
  const [deleteMovieTarget, setDeleteMovieTarget] = useState<Movie | null>(null);
  const [openingMovieId, setOpeningMovieId] = useState<string | null>(null);
  const [corsDialog, setCorsDialog] = useState(false);
  const [archiveConnection, setArchiveConnection] = useState<Connection | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [movieTitle, setMovieTitle] = useState("");
  const [movieDescription, setMovieDescription] = useState("");
  const [movieGenre, setMovieGenre] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [isPremium, setIsPremium] = useState(false);
  const [uploadingSessionId, setUploadingSessionId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [selectedResumeSession, setSelectedResumeSession] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [cancelTarget, setCancelTarget] = useState<UploadSession | null>(null);
  const uploadXhr = useRef<XMLHttpRequest | null>(null);
  const pauseRequested = useRef<string | null>(null);
  const cancelRequested = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const loadAll = useCallback(async (requestedId?: string) => {
    setLoading(true);
    try {
      const data = await invokeManager({ action: "list-connections" });
      const available = data.connections ?? [];
      setConnections(available);
      setCloudflareSlots(data.cloudflareSlots ?? []);
      setLegacyStorageAvailable(data.legacyStorageAvailable === true);
      window.dispatchEvent(new Event(STORAGE_NAV_EVENT));
      setSessions(data.sessions ?? []);
      setHistory(data.history ?? []);
      setMovies(data.movies ?? []);
      const targetId = requestedId ?? routeConnectionId ?? activeId;
      const nextId = available.some((item) => item.id === targetId) ? targetId : available.find((item) => item.is_enabled)?.id ?? available[0]?.id ?? "";
      setActiveId(nextId);
      if (routeConnectionId && nextId && routeConnectionId !== nextId) navigate(`/admin/storage/${nextId}`, { replace: true });
      else if (!routeConnectionId && nextId) navigate(`/admin/storage/${nextId}`, { replace: true });
      if (nextId) {
        setOverview(emptyOverview());
        const details = await invokeManager({ action: "overview", connectionId: nextId });
        setOverview(details);
        setSessions(details.sessions ?? []);
        setHistory((data.history ?? []).filter((entry) => entry.storage_connection_id === nextId));
        setMovies((details.movies ?? []).length ? details.movies ?? [] : (data.movies ?? []).filter((movie) => movie.storage_connection_id === nextId));
      } else { setOverview(emptyOverview()); setHistory([]); setMovies(data.movies ?? []); }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "R2 স্টোরেজের তথ্য আনা যায়নি।");
    } finally { setLoading(false); }
  }, [activeId, navigate, routeConnectionId]);

  useEffect(() => { if (!checking && isAdmin) void loadAll(routeConnectionId); }, [checking, isAdmin, routeConnectionId]);

  const selectedConnection = useMemo(() => connections.find((connection) => connection.id === activeId) ?? null, [connections, activeId]);
  const connectionSessions = useMemo(() => sessions.filter((session) => session.storage_connection_id === activeId), [sessions, activeId]);
  const connectionHistory = useMemo(() => history.filter((entry) => entry.storage_connection_id === activeId), [history, activeId]);
  const connectionMovies = useMemo(() => movies.filter((movie) => movie.storage_connection_id === activeId && movie.upload_status === "uploaded"), [movies, activeId]);
  const usedBytes = overview?.bucketUsageBytes ?? selectedConnection?.usage_bytes ?? null;
  const remainingBytes = usedBytes === null ? null : getR2ReferenceRemainingBytes(usedBytes);
  const usedPercent = usedBytes === null ? 0 : Math.min(100, usedBytes / R2_REFERENCE_STORAGE_BYTES * 100);
  const selectedCloudflareSlotAvailable = cloudflareSlots.includes(Number(draft.cloudflareSlot)) || Boolean(draft.cloudflareApiToken.trim()) || (draft.hasCloudflareApiToken && !draft.clearCloudflareApiToken);

  const refresh = () => void loadAll(activeId);

  const saveConnection = async () => {
    setBusy(true);
    try {
      const result = await invokeManager({
        action: "save-connection", id: draft.id || null, storageName: draft.storageName,
        accountId: draft.accountId, bucketName: draft.bucketName, endpointUrl: draft.endpointUrl,
        accessKeyId: draft.accessKeyId, secretAccessKey: draft.secretAccessKey,
        cloudflareSlot: Number(draft.cloudflareSlot),
        cloudflareApiToken: draft.cloudflareApiToken,
        clearCloudflareApiToken: draft.clearCloudflareApiToken,
        isEnabled: draft.isEnabled, priority: Number(draft.priority),
      });
      setConnectionDialog(false);
      toast.success(draft.id ? "R2 সংযোগ আপডেট হয়েছে।" : "নতুন R2 সংযোগ যোগ হয়েছে।");
      await loadAll(result.id ?? draft.id);
      setDraft(emptyDraft);
    } catch (error) { toast.error(error instanceof Error ? error.message : "R2 সংযোগ সংরক্ষণ করা যায়নি।"); }
    finally { setBusy(false); }
  };

  const importLegacyStorage = async () => {
    setBusy(true);
    try {
      const result = await invokeManager({ action: "import-legacy-connection" });
      setLegacyStorageAvailable(false);
      toast.success(result.imported === false ? "পুরোনো R2 আগে থেকেই তালিকায় আছে।" : "আগের R2 স্টোরেজ তালিকায় যোগ হয়েছে; আগের ফাইল অপরিবর্তিত আছে।");
      await loadAll(result.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "আগের R2 স্টোরেজ আনা যায়নি।");
    } finally { setBusy(false); }
  };

  const openCatalogImport = (file: BucketFile) => {
    setCatalogFile(file);
    setCatalogTitle(file.key.split("/").pop()?.replace(/\.[^.]*$/, "") ?? "");
    setCatalogDescription("");
    setCatalogPosterUrl("");
    setCatalogPremium(false);
    setCatalogGenre("");
  };

  const addExistingFileToCatalog = async () => {
    if (!activeId || !catalogFile) return;
    setBusy(true);
    try {
      const result = await invokeManager({
        action: "catalog-import-existing-file",
        connectionId: activeId,
        key: catalogFile.key,
        title: catalogTitle,
        description: catalogDescription,
        posterUrl: catalogPosterUrl,
        isPremium: catalogPremium,
        genre: catalogGenre,
      });
      setCatalogFile(null);
      toast.success("ভিডিওটি মুভি catalog-এ যোগ হয়েছে; bucket-এর ফাইল আগের জায়গাতেই আছে।");
      await loadAll(activeId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ভিডিওটি catalog-এ যোগ করা যায়নি।");
    } finally { setBusy(false); }
  };

  const openMovieEditor = (movie: Movie) => {
    setEditingMovie(movie);
    setMovieDraft({ title: movie.title, description: movie.description, posterUrl: movie.poster_url, isPremium: movie.is_premium, genre: movie.genre ?? "" });
  };

  const saveMovieDetails = async () => {
    if (!editingMovie) return;
    setBusy(true);
    try {
      await invokeManager({ action: "update-movie-catalog", movieId: editingMovie.id, ...movieDraft });
      setEditingMovie(null);
      toast.success("মুভির তথ্য আপডেট হয়েছে।");
      await loadAll(activeId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "মুভির তথ্য আপডেট করা যায়নি।");
    } finally { setBusy(false); }
  };

  const openMoviePreview = async (movie: Movie) => {
    const previewTab = window.open("about:blank", "_blank");
    if (previewTab) previewTab.opener = null;
    setOpeningMovieId(movie.id);
    try {
      const result = await invokeManager({ action: "movie-preview-url", movieId: movie.id });
      if (!result.url) throw new Error("ভিডিওর অস্থায়ী লিংক তৈরি হয়নি।");
      if (previewTab) previewTab.location.replace(result.url);
      else window.location.assign(result.url);
    } catch (error) {
      previewTab?.close();
      toast.error(error instanceof Error ? error.message : "ভিডিও খোলা যায়নি।");
    } finally { setOpeningMovieId(null); }
  };

  const deleteCatalogMovie = async () => {
    if (!deleteMovieTarget) return;
    setBusy(true);
    try {
      await invokeManager({ action: "delete-movie-catalog", movieId: deleteMovieTarget.id, confirm: true });
      setDeleteMovieTarget(null);
      toast.success("মুভি ও R2-র মূল ভিডিও স্থায়ীভাবে মুছে গেছে।");
      await loadAll(activeId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "মুভি মুছে ফেলা যায়নি।");
      await loadAll(activeId);
    } finally { setBusy(false); }
  };

  const editConnection = (connection: Connection) => {
    setDraft({ id: connection.id, storageName: connection.storage_name, accountId: connection.account_id, bucketName: connection.bucket_name, endpointUrl: connection.endpoint_url, accessKeyId: "", secretAccessKey: "", cloudflareApiToken: "", hasCloudflareApiToken: Boolean(connection.hasCloudflareApiToken), clearCloudflareApiToken: false, cloudflareSlot: String(connection.cloudflareSlot ?? 0), priority: String(connection.priority), isEnabled: connection.is_enabled });
    setConnectionDialog(true);
  };

  const toggleConnection = async (connection: Connection, enabled: boolean) => {
    try { await invokeManager({ action: "set-enabled", connectionId: connection.id, enabled }); await loadAll(connection.id); toast.success(enabled ? "R2 স্টোরেজ চালু হয়েছে।" : "R2 স্টোরেজ বন্ধ হয়েছে।"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "স্টোরেজের অবস্থা বদলানো যায়নি।"); }
  };

  const testConnection = async (connection: Connection) => {
    setBusy(true);
    try {
      const result = await invokeManager({ action: "test-connection", connectionId: connection.id });
      toast.success(`${connection.storage_name}: সংযোগ ঠিক আছে · ${formatR2Bytes(result.bucketUsageBytes ?? 0)}`);
      await loadAll(connection.id);
    } catch (error) { toast.error(error instanceof Error ? error.message : "R2 সংযোগ পরীক্ষা ব্যর্থ হয়েছে।"); await loadAll(connection.id); }
    finally { setBusy(false); }
  };

  const configureCors = async () => {
    if (!activeId) return;
    setBusy(true);
    try {
      await invokeManager({ action: "configure-cors", connectionId: activeId, confirm: true });
      toast.success("এই সাইটের upload permission যোগ হয়েছে; আগের নিয়ম রাখা হয়েছে।");
      setCorsDialog(false);
      await loadAll(activeId);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Bucket-এর permission যোগ করা যায়নি।"); }
    finally { setBusy(false); }
  };

  const archiveSelected = async () => {
    if (!archiveConnection) return;
    setBusy(true);
    try {
      const result = await invokeManager({ action: "archive-connection", connectionId: archiveConnection.id, confirm: true });
      toast.success(`স্টোরেজ আর্কাইভ হয়েছে। ${result.movieCount ?? 0}টি মুভির রেকর্ড ও ফাইল রাখা হয়েছে।`);
      setArchiveConnection(null);
      await loadAll();
    } catch (error) { toast.error(error instanceof Error ? error.message : "স্টোরেজ আর্কাইভ করা যায়নি।"); }
    finally { setBusy(false); }
  };

  const startUpload = async () => {
    if (!activeId || !selectedFile) return;
    const title = movieTitle.trim() || selectedFile.name.replace(/\.[^.]*$/, "");
    setBusy(true);
    try {
      const session = await invokeManager({ action: "upload-start", connectionId: activeId, fileName: selectedFile.name, fileSize: selectedFile.size, fileLastModified: selectedFile.lastModified, contentType: selectedFile.type || "video/mp4", chunkSize: PART_SIZE, title, description: movieDescription, posterUrl, isPremium, genre: movieGenre });
      setBusy(false);
      await runUpload(session.sessionId ?? "", selectedFile, session);
    } catch (error) { setBusy(false); toast.error(error instanceof Error ? error.message : "আপলোড শুরু করা যায়নি।"); await loadAll(activeId); }
  };

  const runUpload = async (sessionId: string, file: File, initial?: ApiResult) => {
    if (!sessionId) { toast.error("আপলোড সেশন তৈরি হয়নি।"); return; }
    if (file.size > 5 * 1024 ** 3 || file.size <= 0) { toast.error("ফাইলটি ৫ GiB সীমার মধ্যে হতে হবে।"); return; }
    setUploadingSessionId(sessionId);
    setActiveSessionId(sessionId);
    pauseRequested.current = null;
    try {
      const startInfo = initial ?? await invokeManager({ action: "upload-refresh", sessionId });
      const saved = startInfo.uploadedParts ?? connectionSessions.find((session) => session.id === sessionId)?.uploaded_parts ?? [];
      const addedSize = getR2UploadedBytes(saved);
      const partUrls = startInfo.partUrls ?? [];
      const ranges = getR2PartRanges(file.size, startInfo.chunkSize ?? PART_SIZE);
      const urls = new Map(partUrls.map((part) => [part.partNumber, part]));
      const completeParts = [...saved];
      setUploadProgress(Math.min(100, Math.round(addedSize / file.size * 100)));
      for (const range of ranges) {
        if (cancelRequested.current === sessionId) break;
        if (completeParts.some((part) => part.partNumber === range.partNumber)) continue;
        const partUrl = urls.get(range.partNumber);
        if (!partUrl) throw new Error("Upload-এর পরের অংশের অস্থায়ী লিংক পাওয়া যায়নি। আবার শুরু করুন।");
        const blob = file.slice(range.start, range.end, file.type || "application/octet-stream");
        const etag = await putPart(partUrl.url, blob, (loaded) => {
          const total = getR2UploadedBytes(completeParts) + loaded;
          setUploadProgress(Math.min(100, Math.round(total / file.size * 100)));
        }, (xhr) => { uploadXhr.current = xhr; });
        const part = { partNumber: range.partNumber, etag, size: blob.size };
        await invokeManager({ action: "upload-part-saved", sessionId, ...part });
        completeParts.push(part);
        setUploadProgress(Math.min(100, Math.round(getR2UploadedBytes(completeParts) / file.size * 100)));
        if (pauseRequested.current === sessionId) {
          await invokeManager({ action: "upload-pause", sessionId });
          toast.message("আপলোড বিরতিতে রাখা হয়েছে। পরে একই ভিডিও বেছে চালিয়ে যেতে পারবেন।");
          await loadAll(activeId);
          return;
        }
      }
      if (cancelRequested.current === sessionId) throw new DOMException("Upload cancelled", "AbortError");
      await invokeManager({ action: "upload-complete", sessionId });
      setSelectedFile(null); setMovieTitle(""); setMovieDescription(""); setPosterUrl(""); setIsPremium(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("ভিডিও আপলোড ও মুভি তালিকায় সংরক্ষণ হয়েছে।");
      await loadAll(activeId);
    } catch (error) {
      if (pauseRequested.current === sessionId) {
        try { await invokeManager({ action: "upload-pause", sessionId }); await loadAll(activeId); toast.message("আপলোড বিরতিতে রাখা হয়েছে।"); }
        catch (pauseError) { toast.error(pauseError instanceof Error ? pauseError.message : "আপলোড বিরতিতে রাখা যায়নি।"); }
        return;
      }
      if (cancelRequested.current === sessionId) {
        try { await invokeManager({ action: "upload-cancel", sessionId }); setCancelTarget(null); toast.message("অসমাপ্ত upload বাতিল করা হয়েছে।"); await loadAll(activeId); }
        catch (cancelError) { toast.error(cancelError instanceof Error ? cancelError.message : "Upload বাতিল করা যায়নি।"); }
        return;
      }
      const message = error instanceof Error ? error.message : "ভিডিও আপলোড ব্যর্থ হয়েছে।";
      try { await invokeManager({ action: "upload-fail", sessionId, error: message }); } catch { /* keep the original upload error */ }
      toast.error(message);
      await loadAll(activeId);
    } finally {
      setUploadingSessionId(null); setActiveSessionId(null); cancelRequested.current = null; uploadXhr.current = null;
    }
  };

  const pauseUpload = () => {
    if (!activeSessionId) return;
    pauseRequested.current = activeSessionId;
    uploadXhr.current?.abort();
  };

  const resumeUpload = async () => {
    const session = connectionSessions.find((item) => item.id === selectedResumeSession);
    if (!session || !resumeFile) { toast.error("আগের একই ভিডিও ফাইলটি বেছে নিন।"); return; }
    if (session.file_size !== resumeFile.size || session.file_name !== resumeFile.name || session.file_last_modified !== resumeFile.lastModified) { toast.error("পুনরায় শুরু করতে একই নাম, আকার ও পরিবর্তনের তারিখের ভিডিও ফাইল লাগবে।"); return; }
    setBusy(true);
    try {
      const refreshed = await invokeManager({ action: "upload-refresh", sessionId: session.id });
      await runUpload(session.id, resumeFile, refreshed);
    }
    finally { setBusy(false); }
  };

  const cancelUpload = async (session: UploadSession) => {
    if (session.id === activeSessionId) {
      pauseRequested.current = null;
      cancelRequested.current = session.id;
      uploadXhr.current?.abort();
      return;
    }
    setBusy(true);
    try { await invokeManager({ action: "upload-cancel", sessionId: session.id }); setCancelTarget(null); toast.message("অসমাপ্ত upload বাতিল করা হয়েছে।"); await loadAll(activeId); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Upload বাতিল করা যায়নি।"); }
    finally { setBusy(false); }
  };

  if (checking || loading) return <R2AdminSidebar activeConnectionId={activeId}><div className="flex min-h-[60vh] items-center justify-center text-muted-foreground"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> তথ্য লোড হচ্ছে…</div></R2AdminSidebar>;

  return (
    <R2AdminSidebar activeConnectionId={activeId}>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <header className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><HardDrive size={15} /> MULTI R2 · {connections.length.toLocaleString("bn-BD")}টি স্টোরেজ</p>
            <h1 className="font-display text-3xl">স্টোরেজ ব্যবস্থাপনা</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">প্রতিটি R2 bucket-এর ভিডিও, আপলোড ও ব্যবহার আলাদাভাবে পরিচালনা করুন।</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={refresh} disabled={busy}><RefreshCw size={14} /> রিফ্রেশ</Button>
            <Button type="button" size="sm" onClick={() => { setDraft(emptyDraft); setConnectionDialog(true); }}><Plus size={15} /> R2 যোগ করুন</Button>
          </div>
        </header>

        {legacyStorageAvailable && (
          <section className="flex flex-col gap-3 border-l-2 border-primary bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><h2 className="text-sm font-semibold">আগের R2 স্টোরেজ পাওয়া গেছে</h2><p className="mt-1 text-xs text-muted-foreground">পুরোনো R2 সেটিংস নতুন তালিকায় যোগ হবে। bucket বা ভিডিও ফাইল সরানো, মুছে ফেলা বা পরিবর্তন করা হবে না।</p></div>
            <Button type="button" size="sm" className="shrink-0" onClick={() => void importLegacyStorage()} disabled={busy}><HardDrive size={14} /> আগের R2 তালিকায় আনুন</Button>
          </section>
        )}

        {connections.length === 0 ? (
          <div className="grid min-h-64 place-items-center border-y border-border py-12 text-center">
            <div><HardDrive className="mx-auto mb-3 text-muted-foreground" size={32} /><h2 className="font-display text-xl">এখনো কোনো R2 স্টোরেজ নেই</h2><p className="mt-1 text-sm text-muted-foreground">আপনার প্রথম bucket যোগ করে ভিডিও আপলোড শুরু করুন।</p><Button className="mt-4" onClick={() => { setDraft(emptyDraft); setConnectionDialog(true); }}><Plus size={15} /> প্রথম স্টোরেজ যোগ করুন</Button></div>
          </div>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {connections.map((connection) => (
                <article key={connection.id} className={`border p-3 ${activeId === connection.id ? "border-primary/60 bg-primary/5" : "border-border bg-card/40"}`}>
                  <button type="button" onClick={() => navigate(`/admin/storage/${connection.id}`)} className="flex w-full min-w-0 items-start justify-between gap-2 text-left">
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{connection.storage_name}</span><span className="mt-1 block truncate text-[11px] text-muted-foreground">{connection.bucket_name} · Cloudflare account {connection.cloudflareSlot + 1} · priority {connection.priority}</span></span>
                    <Badge variant={connection.connection_status === "healthy" ? "secondary" : connection.connection_status === "unhealthy" ? "destructive" : "outline"}>{connection.connection_status === "healthy" ? "সক্রিয়" : connection.connection_status === "unhealthy" ? "সমস্যা" : "পরীক্ষিত নয়"}</Badge>
                  </button>
                  <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
                    <span className="text-[10px] text-muted-foreground">{connection.object_count?.toLocaleString("bn-BD") ?? "—"}টি ফাইল · {connection.usage_bytes == null ? "—" : formatR2Bytes(connection.usage_bytes)}</span>
                    <div className="flex items-center gap-1">
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="সংযোগ পরীক্ষা" aria-label={`${connection.storage_name} পরীক্ষা`} onClick={() => void testConnection(connection)} disabled={busy}><Activity size={15} /></Button>
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="সংযোগ সম্পাদনা" aria-label={`${connection.storage_name} সম্পাদনা`} onClick={() => editConnection(connection)}><Pencil size={15} /></Button>
                      <Switch aria-label={`${connection.storage_name} ${connection.is_enabled ? "বন্ধ" : "চালু"} করুন`} checked={connection.is_enabled} onCheckedChange={(checked) => void toggleConnection(connection, checked)} />
                    </div>
                  </div>
                  <Button type="button" variant={connection.hasCloudflareApiToken ? "outline" : "default"} size="sm" className="mt-2 w-full" onClick={() => editConnection(connection)}><KeyRound size={14} /> {connection.hasCloudflareApiToken ? "API Token বসানো আছে · বদলান" : "Cloudflare API Token বসান"}</Button>
                </article>
              ))}
            </section>

            {selectedConnection && overview && (
              <>
                <section className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><p className="text-xs text-muted-foreground">নির্বাচিত bucket</p><h2 className="truncate font-display text-2xl">{selectedConnection.storage_name} <span className="text-muted-foreground">/ {selectedConnection.bucket_name}</span></h2></div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => void testConnection(selectedConnection)} disabled={busy}><Activity size={14} /> সংযোগ পরীক্ষা</Button>
                    <Button variant="outline" size="sm" onClick={() => setArchiveConnection(selectedConnection)}><Archive size={14} /> আর্কাইভ</Button>
                    <Button variant="outline" size="sm" onClick={() => void loadAll(activeId)} disabled={busy}><RefreshCw size={14} /> রিফ্রেশ</Button>
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="border border-border p-4"><p className="text-xs text-muted-foreground">স্টোরেজ ব্যবহার</p><p className="mt-2 font-display text-2xl">{usedBytes === null ? "—" : formatR2Bytes(usedBytes)}</p><p className="mt-1 text-[10px] text-muted-foreground">{overview.lastCheckedAt ? `পরীক্ষা ${new Date(overview.lastCheckedAt).toLocaleString("bn-BD")}` : "প্রকৃত তথ্য"}</p></div>
                  <div className="border border-border p-4"><p className="text-xs text-muted-foreground">২০ GB হিসাবি বাকি</p><p className="mt-2 font-display text-2xl">{remainingBytes === null ? "—" : formatR2Bytes(remainingBytes)}</p><p className="mt-1 text-[10px] text-muted-foreground">শুধু দেখানোর হিসাব, আপলোড সীমা নয়</p></div>
                  <div className="border border-border p-4"><p className="text-xs text-muted-foreground">এই bucket-এর ফাইল</p><p className="mt-2 font-display text-2xl">{overview.bucketObjectCount?.toLocaleString("bn-BD") ?? "—"}</p><p className="mt-1 text-[10px] text-muted-foreground">সাম্প্রতিক তালিকা সর্বোচ্চ ১,০০০টি</p></div>
                  <div className="border border-border p-4"><p className="text-xs text-muted-foreground">মুভি / সক্রিয় আপলোড</p><p className="mt-2 font-display text-2xl">{connectionMovies.length} / {connectionSessions.filter((session) => ["uploading", "paused", "failed"].includes(session.upload_status)).length}</p><p className="mt-1 text-[10px] text-muted-foreground">এই storage-র নিজস্ব তালিকা</p></div>
                </section>

                <section className="border border-border p-4 sm:p-5">
                  <div className="mb-2 flex justify-between gap-3 text-xs"><span>২০ GB সূচকের তুলনায়</span><span className="text-muted-foreground">{usedBytes === null ? "প্রকৃত তথ্য নেই" : `${usedPercent.toFixed(1)}%`}</span></div>
                  <Progress value={usedPercent} className="h-2" />
                  <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px] text-muted-foreground"><span>{usedBytes === null ? "প্রকৃত usage পাওয়া যায়নি" : `ব্যবহার ${formatR2Bytes(usedBytes)}`}</span><span>কোনো upload cap নয়</span></div>
                </section>

                {!overview.uploadAllowed && (
                  <section role="alert" className="flex flex-col gap-3 border-l-2 border-destructive bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 gap-3"><ShieldAlert className="mt-0.5 shrink-0 text-destructive" size={18} /><div><h3 className="text-sm font-semibold">এই সাইটের upload permission নিশ্চিত করা যায়নি</h3><p className="mt-1 break-words text-xs text-muted-foreground">{overview.corsError?.status === 403 ? `${overview.corsError.details ?? "Cloudflare অনুরোধ প্রত্যাখ্যান করেছে।"} · Workers R2 Storage Read/Edit permission ও সঠিক account access পরীক্ষা করুন।` : overview.corsError?.details ?? "Bucket CORS নিয়মে এই সাইটের PUT অনুমতি দরকার।"}</p></div></div>
                    <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setCorsDialog(true)} disabled={busy}><CloudUpload size={14} /> CORS নিয়ম যোগ করুন</Button>
                  </section>
                )}

                <section className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
                  <div className="min-w-0 space-y-3">
                    <header className="flex items-center justify-between gap-3"><div><h3 className="font-display text-xl">আপলোড করা ভিডিও</h3><p className="text-xs text-muted-foreground">{connectionMovies.length.toLocaleString("bn-BD")}টি ক্যাটালগ ভিডিও · {overview.files?.length ?? 0}টি সাম্প্রতিক bucket file</p></div><FileVideo2 className="text-muted-foreground" size={18} /></header>
                    {overview.filesError && <p role="alert" className="border-l-2 border-destructive p-3 text-xs text-destructive">{overview.filesError.details ?? "R2 object list পাওয়া যায়নি। S3 key-তে List/Get permission পরীক্ষা করুন।"}</p>}
                    {overview.isTruncated && <p className="text-[10px] text-muted-foreground">এই bucket-এ আরও ফাইল আছে; এখানে সাম্প্রতিক ১,০০০টির হিসাব দেখা যাচ্ছে।</p>}
                    {connectionMovies.length ? <div className="divide-y divide-border border-y border-border">{connectionMovies.map((movie) => <div key={movie.id} className="flex min-w-0 items-center justify-between gap-2 py-3"><div className="flex min-w-0 items-center gap-3">{movie.poster_url ? <img src={movie.poster_url} alt="" className="h-12 w-9 shrink-0 object-cover" /> : <span className="grid h-12 w-9 shrink-0 place-items-center bg-secondary text-muted-foreground"><FileVideo2 size={17} /></span>}<div className="min-w-0"><p className="truncate text-sm font-medium">{movie.title}{movie.is_premium ? " · VIP" : ""}{movie.genre ? ` · ${movie.genre}` : ""}</p><p className="text-[10px] text-muted-foreground">{formatR2Bytes(movie.file_size)} · {new Date(movie.uploaded_at).toLocaleDateString("bn-BD")}</p></div></div><div className="flex shrink-0 items-center gap-1"><Badge variant="outline">মুভি</Badge><Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="ভিডিও দেখুন" aria-label={`${movie.title} ভিডিও দেখুন`} onClick={() => void openMoviePreview(movie)} disabled={openingMovieId === movie.id}><ExternalLink size={14} /></Button><Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="মুভির তথ্য সম্পাদনা" aria-label={`${movie.title} সম্পাদনা`} onClick={() => openMovieEditor(movie)} disabled={busy}><Pencil size={14} /></Button><Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="ভিডিও মুছুন" aria-label={`${movie.title} মুছুন`} onClick={() => setDeleteMovieTarget(movie)} disabled={busy}><Trash2 size={14} /></Button></div></div>)}</div> : <div className="grid min-h-32 place-items-center border-y border-border text-center text-sm text-muted-foreground">এখনো এই storage-তে ক্যাটালগ ভিডিও নেই।</div>}
                    {overview.files?.length ? <details className="border-b border-border py-3"><summary className="cursor-pointer text-xs text-muted-foreground">R2 bucket-এর সাম্প্রতিক file list</summary><div className="mt-2 divide-y divide-border">{overview.files.map((file) => {
                      const catalogMovie = connectionMovies.find((movie) => movie.object_key === file.key);
                      return <div key={file.key} className="flex min-w-0 items-center justify-between gap-3 py-2"><span className="min-w-0 truncate text-xs" title={file.key}>{file.key.split("/").pop()} {catalogMovie ? <span className="text-muted-foreground">· {catalogMovie.title}</span> : null}</span><span className="flex shrink-0 items-center gap-2"><span className="text-[10px] text-muted-foreground">{formatR2Bytes(file.size)}</span>{catalogMovie ? <Badge variant="secondary">Catalog-এ আছে</Badge> : <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-[10px]" onClick={() => openCatalogImport(file)}>মুভি হিসেবে যোগ</Button>}</span></div>;
                    })}</div></details> : null}
                  </div>

                  <div className="min-w-0 space-y-4">
                    <div><h3 className="font-display text-xl">নতুন ভিডিও আপলোড</h3><p className="text-xs text-muted-foreground">ভিডিওটি কেবল {selectedConnection.bucket_name} bucket-এ যাবে।</p></div>
                    <div className="space-y-3">
                      <div><label className="mb-1 block text-[11px]">মুভির নাম</label><Input value={movieTitle} onChange={(event) => setMovieTitle(event.target.value)} maxLength={255} placeholder="খালি রাখলে ফাইলের নাম হবে" disabled={Boolean(uploadingSessionId)} /></div>
                      <div><label className="mb-1 block text-[11px]">জনরা</label><Input value={movieGenre} onChange={(event) => setMovieGenre(event.target.value)} maxLength={100} placeholder="Action" className="h-11" disabled={Boolean(uploadingSessionId)} /></div>
                      <div><label className="mb-1 block text-[11px]">বর্ণনা</label><Textarea value={movieDescription} onChange={(event) => setMovieDescription(event.target.value)} maxLength={5000} rows={2} placeholder="ঐচ্ছিক" disabled={Boolean(uploadingSessionId)} /></div>
                      <div><label className="mb-1 block text-[11px]">থাম্বনেইল ছবি</label><PosterUpload value={posterUrl} onChange={setPosterUrl} disabled={Boolean(uploadingSessionId)} /></div>
                      <label className="flex items-center justify-between gap-3 text-xs"><span>VIP ভিডিও</span><Switch checked={isPremium} onCheckedChange={setIsPremium} disabled={Boolean(uploadingSessionId)} /></label>
                      <input ref={fileInputRef} type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.m4v,.mkv,.avi" className="sr-only" aria-label="ভিডিও ফাইল নির্বাচন করুন" onChange={(event) => { const file = event.currentTarget.files?.[0] ?? null; if (file) { const error = getR2UploadValidationError(file); if (error) { toast.error(error); event.currentTarget.value = ""; setSelectedFile(null); return; } setSelectedFile(file); setMovieTitle(file.name.replace(/\.[^.]*$/, "")); } }} disabled={Boolean(uploadingSessionId)} />
                      <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => fileInputRef.current?.click()} disabled={Boolean(uploadingSessionId)}><FileVideo2 size={15} /> ফাইল বেছে নিন</Button>{selectedFile && <Button type="button" variant="ghost" size="icon" aria-label="ফাইল সরান" onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} disabled={Boolean(uploadingSessionId)}><X /></Button>}</div>
                      {selectedFile && <div className="space-y-2 border-y border-border py-3"><p className="break-all text-xs font-medium">{selectedFile.name}</p><div className="flex justify-between text-[10px] text-muted-foreground"><span>{formatR2Bytes(selectedFile.size)} · multipart upload</span><span>{uploadProgress}%</span></div>{uploadingSessionId && <Progress value={uploadProgress} className="h-2" />}</div>}
                      {uploadingSessionId ? <Button type="button" variant="outline" className="w-full" onClick={pauseUpload}><X size={15} /> আপলোড বিরতি দিন</Button> : <Button type="button" className="w-full" onClick={() => void startUpload()} disabled={!selectedFile || busy || !selectedConnection.is_enabled || overview.uploadAllowed !== true}><Upload size={15} /> ভিডিও আপলোড করুন</Button>}
                      {overview.uploadAllowed !== true && <p className="text-[10px] text-destructive">এই সাইটের CORS PUT permission নিশ্চিত না হওয়া পর্যন্ত আপলোড বন্ধ।</p>}
                      <p className="text-[10px] text-muted-foreground">সর্বোচ্চ ৫ GiB · ২০ GB শুধু তুলনার হিসাব · R2 storage/request খরচ হতে পারে।</p>
                    </div>
                    {connectionSessions.some((session) => ["paused", "failed", "uploading"].includes(session.upload_status)) && !uploadingSessionId && <div className="border-t border-border pt-4"><h4 className="text-sm font-semibold">Անավարտ upload շարունակել</h4><select className="mt-2 h-9 w-full rounded-md border border-input bg-background px-3 text-xs" value={selectedResumeSession} onChange={(event) => setSelectedResumeSession(event.target.value)} aria-label="আগের আপলোড বেছে নিন"><option value="">Upload বেছে নিন</option>{connectionSessions.filter((session) => ["paused", "failed", "uploading"].includes(session.upload_status)).map((session) => <option key={session.id} value={session.id}>{session.file_name} · {session.upload_status} · {Math.round(getR2UploadedBytes(session.uploaded_parts ?? []) / session.file_size * 100)}%</option>)}</select><input ref={resumeInputRef} type="file" className="sr-only" aria-label="আবার শুরু করার জন্য ভিডিও ফাইল নির্বাচন করুন" onChange={(event) => setResumeFile(event.currentTarget.files?.[0] ?? null)} /><div className="mt-2 flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => resumeInputRef.current?.click()}><FileVideo2 size={14} /> একই ফাইল বেছে নিন</Button><Button type="button" onClick={() => void resumeUpload()} disabled={!selectedResumeSession || !resumeFile || busy}><ChevronRight size={15} /> চালিয়ে যান</Button></div></div>}
                  </div>
                </section>

                {connectionSessions.some((session) => ["uploading", "paused", "failed"].includes(session.upload_status)) && (
                  <section className="border-t border-border pt-4">
                    <h3 className="font-display text-lg">অসমাপ্ত upload</h3>
                    <div className="mt-2 divide-y divide-border border-y border-border">
                      {connectionSessions.filter((session) => ["uploading", "paused", "failed"].includes(session.upload_status)).map((session) => (
                        <div key={session.id} className="flex items-center justify-between gap-3 py-2">
                          <span className="min-w-0 truncate text-xs">{session.file_name} · {session.upload_status}</span>
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" title="অসমাপ্ত upload বাতিল" aria-label={`${session.file_name} upload বাতিল`} onClick={() => setCancelTarget(session)} disabled={busy}>
                            <X size={14} />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="grid gap-8 border-t border-border pt-5 lg:grid-cols-2">
                  <div className="min-w-0"><h3 className="font-display text-xl">আপলোড queue</h3>{connectionSessions.length ? <div className="mt-2 divide-y divide-border border-y border-border">{connectionSessions.map((session) => <div key={session.id} className="py-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-medium">{session.file_name}</p><p className="mt-1 text-[10px] text-muted-foreground">{formatR2Bytes(getR2UploadedBytes(session.uploaded_parts ?? []))} / {formatR2Bytes(session.file_size)} · {new Date(session.created_at).toLocaleString("bn-BD")}</p></div><div className="flex shrink-0 items-center gap-2"><Badge variant={session.upload_status === "completed" ? "secondary" : session.upload_status === "failed" ? "destructive" : "outline"}>{session.upload_status}</Badge>{["uploading", "paused", "failed"].includes(session.upload_status) && <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="অসমাপ্ত upload বাতিল" aria-label={`${session.file_name} upload বাতিল`} onClick={() => setCancelTarget(session)} disabled={busy}><X size={14} /></Button>}</div></div>{session.last_error && <p className="mt-1 break-words text-[10px] text-destructive">{session.last_error}</p>}{uploadingSessionId === session.id && <Progress value={uploadProgress} className="mt-2 h-1.5" />}</div>)}</div> : <p className="mt-2 border-y border-border py-6 text-xs text-muted-foreground">এই storage-তে কোনো upload session নেই।</p>}</div>
                  <div className="min-w-0"><h3 className="font-display text-xl">Upload history</h3>{connectionHistory.length ? <div className="mt-2 divide-y divide-border border-y border-border">{connectionHistory.slice(0, 50).map((entry) => <div key={entry.id} className="py-3"><div className="flex justify-between gap-3"><span className="text-xs">{formatR2Bytes(entry.file_size)}</span><span className="text-[10px] text-muted-foreground">{new Date(entry.started_at).toLocaleString("bn-BD")}</span><Badge variant={entry.status === "completed" ? "secondary" : entry.status === "failed" ? "destructive" : "outline"}>{entry.status}</Badge></div>{entry.error_message && <p className="mt-1 break-words text-[10px] text-destructive">{entry.error_message}</p>}</div>)}</div> : <p className="mt-2 border-y border-border py-6 text-xs text-muted-foreground">এখনো কোনো upload history নেই।</p>}</div>
                </section>
              </>
            )}
            {selectedConnection && !selectedConnection.is_enabled && <p role="status" className="text-xs text-muted-foreground">এই storage বন্ধ আছে। পুরোনো মুভির ফাইল বা metadata মুছবে না; পুনরায় চালু করলে সংযোগ ব্যবহার করা যাবে।</p>}
          </>
        )}
      </div>

      <Dialog open={connectionDialog} onOpenChange={setConnectionDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{draft.id ? "R2 সংযোগ সম্পাদনা" : "নতুন R2 সংযোগ"}</DialogTitle><DialogDescription>R2 key server-side encrypted থাকবে। Cloudflare token নিরাপদ linked connection-এ থাকে; এখানে token-এর মান দেখানো বা সংরক্ষণ করা হয় না।</DialogDescription></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2"><label htmlFor="r2-name" className="text-xs">স্টোরেজের নাম</label><Input id="r2-name" value={draft.storageName} onChange={(event) => setDraft({ ...draft, storageName: event.target.value })} maxLength={255} placeholder="Video Archive 2" /></div>
            <div className="space-y-1"><label htmlFor="r2-account" className="text-xs">Cloudflare Account ID</label><Input id="r2-account" value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })} maxLength={64} autoComplete="off" /></div>
            <div className="space-y-1"><label htmlFor="r2-bucket" className="text-xs">Bucket name</label><Input id="r2-bucket" value={draft.bucketName} onChange={(event) => setDraft({ ...draft, bucketName: event.target.value })} maxLength={63} /></div>
            <div className="space-y-1 sm:col-span-2"><label htmlFor="r2-cloudflare-slot" className="text-xs">এই storage-র Cloudflare account</label><Select value={draft.cloudflareSlot} onValueChange={(value) => setDraft({ ...draft, cloudflareSlot: value })} disabled={busy || cloudflareSlots.length === 0}><SelectTrigger id="r2-cloudflare-slot" aria-label="এই storage-র Cloudflare account"><SelectValue placeholder="Cloudflare account বেছে নিন" /></SelectTrigger><SelectContent>{cloudflareSlots.map((slot) => <SelectItem key={slot} value={String(slot)}>Cloudflare connection {slot + 1}</SelectItem>)}</SelectContent></Select><p className="text-[10px] text-muted-foreground">এই account-এর token-ই এই storage-র CORS ও upload permission পরিচালনা করবে। নতুন account secure connection দিয়ে যুক্ত করে এখানে রিফ্রেশ করুন।</p>{cloudflareSlots.length === 0 && <p role="alert" className="text-[10px] text-destructive">কোনো Cloudflare secure connection যুক্ত নেই — নিচে API token দিন।</p>}</div>
            <div className="space-y-1 sm:col-span-2"><label htmlFor="r2-cf-token" className="text-xs">Cloudflare API Token (CORS / upload permission)</label><Input id="r2-cf-token" type="password" value={draft.cloudflareApiToken} onChange={(event) => setDraft({ ...draft, cloudflareApiToken: event.target.value, clearCloudflareApiToken: false })} autoComplete="new-password" placeholder={draft.hasCloudflareApiToken && !draft.clearCloudflareApiToken ? "Token সংরক্ষিত আছে — বদলাতে নতুনটা দিন" : "Workers R2 Storage → Edit অনুমতিসহ token"} /><p className="text-[10px] text-muted-foreground">Token এনক্রিপ্ট করে সার্ভারে রাখা হয়, আর কখনো দেখানো হয় না। দিলে উপরের account-এর বদলে এই token-ই ব্যবহার হবে। সংরক্ষণের আগে bucket খুলে যাচাই করা হয়।</p>{draft.hasCloudflareApiToken && !draft.clearCloudflareApiToken && <Button type="button" variant="outline" size="sm" onClick={() => setDraft({ ...draft, cloudflareApiToken: "", clearCloudflareApiToken: true })}>সংরক্ষিত token মুছুন</Button>}</div>
            <div className="space-y-1 sm:col-span-2"><label htmlFor="r2-endpoint" className="text-xs">S3 endpoint URL</label><Input id="r2-endpoint" type="url" value={draft.endpointUrl} onChange={(event) => setDraft({ ...draft, endpointUrl: event.target.value })} placeholder="https://ACCOUNT_ID.r2.cloudflarestorage.com" /></div>
            <div className="space-y-1"><label htmlFor="r2-key-id" className="text-xs">R2 Access Key ID</label><Input id="r2-key-id" value={draft.accessKeyId} onChange={(event) => setDraft({ ...draft, accessKeyId: event.target.value })} autoComplete="new-password" placeholder={draft.id ? "পরিবর্তন না করলে ফাঁকা রাখুন" : "Access Key ID"} /></div>
            <div className="space-y-1"><label htmlFor="r2-secret" className="text-xs">R2 Secret Access Key</label><Input id="r2-secret" type="password" value={draft.secretAccessKey} onChange={(event) => setDraft({ ...draft, secretAccessKey: event.target.value })} autoComplete="new-password" placeholder={draft.id ? "পরিবর্তন না করলে ফাঁকা রাখুন" : "Secret Access Key"} /></div>
            <div className="space-y-1"><label htmlFor="r2-priority" className="text-xs">Priority (বেশি সংখ্যা আগে)</label><Input id="r2-priority" type="number" step="1" min="0" value={draft.priority} onChange={(event) => setDraft({ ...draft, priority: event.target.value })} /></div>
            <label className="flex items-center justify-between gap-3 text-xs">সংযোগ চালু রাখুন<Switch checked={draft.isEnabled} onCheckedChange={(checked) => setDraft({ ...draft, isEnabled: checked })} /></label>
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setConnectionDialog(false)} disabled={busy}>বাতিল</Button><Button type="button" onClick={() => void saveConnection()} disabled={busy || !selectedCloudflareSlotAvailable || !draft.storageName.trim() || !draft.accountId.trim() || !draft.bucketName.trim() || !draft.endpointUrl.trim() || (Boolean(draft.accessKeyId.trim()) !== Boolean(draft.secretAccessKey.trim())) || (!draft.id && (!draft.accessKeyId.trim() || !draft.secretAccessKey.trim()))}>{busy && <LoaderCircle className="animate-spin" />} সংযোগ সংরক্ষণ</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingMovie)} onOpenChange={(open) => { if (!open && !busy) setEditingMovie(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>মুভির তথ্য সম্পাদনা</DialogTitle><DialogDescription>শিরোনাম, জনরা, বর্ণনা, poster ও VIP অবস্থা বদলান। ভিডিও ফাইলটি সরানো হবে না।</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><label htmlFor="edit-movie-title" className="text-xs">মুভির নাম</label><Input id="edit-movie-title" value={movieDraft.title} onChange={(event) => setMovieDraft({ ...movieDraft, title: event.target.value })} maxLength={255} /></div>
            <div className="space-y-1"><label htmlFor="edit-movie-genre" className="text-xs">জনরা</label><Input id="edit-movie-genre" value={movieDraft.genre} onChange={(event) => setMovieDraft({ ...movieDraft, genre: event.target.value })} maxLength={100} placeholder="Action" className="h-11" /></div>
            <div className="space-y-1"><label htmlFor="edit-movie-description" className="text-xs">বর্ণনা</label><Textarea id="edit-movie-description" value={movieDraft.description} onChange={(event) => setMovieDraft({ ...movieDraft, description: event.target.value })} maxLength={5000} rows={3} /></div>
            <div className="space-y-1"><label htmlFor="edit-movie-poster" className="text-xs">থাম্বনেইল ছবি</label><PosterUpload id="edit-movie-poster" value={movieDraft.posterUrl} onChange={(url) => setMovieDraft((d) => ({ ...d, posterUrl: url }))} disabled={busy} /></div>
            <label className="flex items-center justify-between gap-3 text-xs"><span>VIP ভিডিও</span><Switch checked={movieDraft.isPremium} onCheckedChange={(checked) => setMovieDraft({ ...movieDraft, isPremium: checked })} /></label>
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setEditingMovie(null)} disabled={busy}>বাতিল</Button><Button type="button" onClick={() => void saveMovieDetails()} disabled={busy || !movieDraft.title.trim()}>{busy && <LoaderCircle className="animate-spin" />} পরিবর্তন সংরক্ষণ</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(catalogFile)} onOpenChange={(open) => { if (!open && !busy) setCatalogFile(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>আগের ভিডিও মুভি তালিকায় যোগ করুন</DialogTitle><DialogDescription>ভিডিও ফাইলটি একই R2 bucket-এ থাকবে; শুধু মুভির তথ্য যোগ হবে।</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <p className="break-all border-y border-border py-2 text-xs text-muted-foreground">{catalogFile?.key}</p>
            <div className="space-y-1"><label htmlFor="catalog-title" className="text-xs">মুভির নাম</label><Input id="catalog-title" value={catalogTitle} onChange={(event) => setCatalogTitle(event.target.value)} maxLength={255} /></div>
            <div className="space-y-1"><label htmlFor="catalog-genre" className="text-xs">জনরা</label><Input id="catalog-genre" value={catalogGenre} onChange={(event) => setCatalogGenre(event.target.value)} maxLength={100} placeholder="Action" className="h-11" /></div>
            <div className="space-y-1"><label htmlFor="catalog-description" className="text-xs">বর্ণনা</label><Textarea id="catalog-description" value={catalogDescription} onChange={(event) => setCatalogDescription(event.target.value)} maxLength={5000} rows={3} /></div>
            <div className="space-y-1"><label htmlFor="catalog-poster" className="text-xs">থাম্বনেইল ছবি</label><PosterUpload id="catalog-poster" value={catalogPosterUrl} onChange={setCatalogPosterUrl} disabled={busy} /></div>
            <label className="flex items-center justify-between gap-3 text-xs"><span>VIP ভিডিও</span><Switch checked={catalogPremium} onCheckedChange={setCatalogPremium} /></label>
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setCatalogFile(null)} disabled={busy}>বাতিল</Button><Button type="button" onClick={() => void addExistingFileToCatalog()} disabled={busy || !catalogTitle.trim()}>{busy && <LoaderCircle className="animate-spin" />} মুভি তালিকায় যোগ করুন</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteMovieTarget)} onOpenChange={(open) => { if (!open && !busy) setDeleteMovieTarget(null); }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>মুভি ও ভিডিও ফাইল স্থায়ীভাবে মুছবেন?</AlertDialogTitle><AlertDialogDescription>“{deleteMovieTarget?.title}” মুভির তালিকা এবং R2-র মূল ভিডিও দুটোই স্থায়ীভাবে মুছে যাবে; ফিরিয়ে আনা যাবে না। কোনো সিরিজের পর্বে যুক্ত থাকলে মুছা বন্ধ হবে। Upload history রেকর্ড অক্ষত থাকবে।</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>বাতিল</AlertDialogCancel><Button type="button" variant="destructive" onClick={() => void deleteCatalogMovie()} disabled={busy}>{busy && <LoaderCircle className="animate-spin" />} স্থায়ীভাবে মুছুন</Button></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={corsDialog} onOpenChange={setCorsDialog}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>এই সাইটের upload permission যোগ করবেন?</AlertDialogTitle><AlertDialogDescription>নির্বাচিত bucket-এ কেবল এই সাইটের PUT/GET/HEAD CORS নিয়ম যোগ হবে। আগের নিয়মগুলো রেখে দেওয়া হবে। R2 storage ও request চার্জ হতে পারে।</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>এখন নয়</AlertDialogCancel><AlertDialogAction asChild><Button type="button" onClick={(event) => { event.preventDefault(); void configureCors(); }} disabled={busy}>{busy && <LoaderCircle className="animate-spin" />} নিশ্চিত করে যোগ করুন</Button></AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>

      <AlertDialog open={Boolean(archiveConnection)} onOpenChange={(open) => { if (!open) setArchiveConnection(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>R2 storage আর্কাইভ করবেন?</AlertDialogTitle><AlertDialogDescription>{archiveConnection?.storage_name} সংযোগ বন্ধ ও আর্কাইভ হবে। এতে সংরক্ষিত {connectionMovies.length}টি মুভি ও upload history থাকবে; কোনো R2 object সরানো বা মুছবে না। সংশ্লিষ্ট মুভি প্লে হবে না যতক্ষণ সংযোগটি চালু করা হয়।</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>বাতিল</AlertDialogCancel><Button type="button" variant="destructive" onClick={() => void archiveSelected()} disabled={busy}>{busy && <LoaderCircle className="animate-spin" />} আর্কাইভ করুন</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>

      <AlertDialog open={Boolean(cancelTarget)} onOpenChange={(open) => { if (!open) setCancelTarget(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>অসমাপ্ত upload বাতিল করবেন?</AlertDialogTitle><AlertDialogDescription>{cancelTarget?.file_name} upload বন্ধ হবে এবং R2-এর চলমান multipart session বাতিল হবে। অন্য কোনো ভিডিও বা movie record এতে বদলাবে না।</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>এখন নয়</AlertDialogCancel><Button type="button" variant="destructive" onClick={() => cancelTarget && void cancelUpload(cancelTarget)} disabled={busy}>{busy && <LoaderCircle className="animate-spin" />} upload বাতিল করুন</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </R2AdminSidebar>
  );
};

export default AdminR2Storage;