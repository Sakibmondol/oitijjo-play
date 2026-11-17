import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, FileVideo2, HardDrive, LoaderCircle, RefreshCw, ShieldAlert, Upload, X } from "lucide-react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { toast } from "sonner";
import { R2AdminSidebar } from "@/components/admin/R2AdminSidebar";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { adminAuth } from "@/lib/admin-auth";
import {
  formatR2Bytes,
  formatR2FunctionError,
  getR2ReferenceRemainingBytes,
  getR2UploadValidationError,
  R2_REFERENCE_STORAGE_BYTES,
} from "@/lib/r2-storage";

type R2Video = {
  key: string;
  size: number;
  lastModified: string | null;
  etag: string | null;
};

type R2Overview = {
  bucketUsageBytes: number | null;
  bucketObjectCount: number | null;
  pendingMultipartUploads: number | null;
  metricsDate: string | null;
  bucket: { name: string; location: string | null; createdAt: string | null };
  videos: R2Video[];
  uploadAllowed: boolean;
  lastCheckedAt: string;
  note: string;
  metricsError?: { status?: number; details?: string; requiredPermission?: string };
  filesError?: { status?: number; details?: string; requiredPermission?: string };
  corsError?: { status?: number; details?: string; requiredPermission?: string; message?: string };
};

type FunctionResult<T> = T & { error?: string; details?: string; status?: number; requiredPermission?: string };

const R2_FUNCTION = "cloudflare-r2-storage";

async function invokeR2<T>(body: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await adminAuth.auth.getSession();
  if (!session?.access_token) throw new Error("অ্যাডমিন সেশন পাওয়া যায়নি। আবার প্রবেশ করুন।");

  const { data, error } = await adminAuth.functions.invoke(R2_FUNCTION, {
    body,
    headers: { Authorization: `Bearer ${session.access_token}` },
  });

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.text().catch(() => "");
      let parsed: { error?: string; status?: number; details?: string; requiredPermission?: string } | null = null;
      try {
        parsed = JSON.parse(details) as typeof parsed;
      } catch {
        parsed = null;
      }
      const message = parsed ? formatR2FunctionError(parsed) : "";
      if (message) throw new Error(message);
    }
    throw new Error(error.message || "R2 অনুরোধটি সম্পন্ন হয়নি।");
  }

  const result = data as FunctionResult<T> | null;
  if (!result) throw new Error("R2 থেকে কোনো তথ্য পাওয়া যায়নি।");
  if (result.error) {
    const message = formatR2FunctionError(result);
    throw new Error(message);
  }
  return result;
}

function putFileWithProgress(url: string, file: File, onProgress: (progress: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`ভিডিও পাঠানো যায়নি (${xhr.status})। R2 bucket-এর upload access ও CORS সেটিংস পরীক্ষা করুন।`));
    });
    xhr.addEventListener("error", () => reject(new Error("ভিডিও পাঠানো যায়নি। R2 bucket-এর browser upload/CORS সেটিংস চালু আছে কি না দেখুন।")));
    xhr.addEventListener("abort", () => reject(new Error("আপলোড বাতিল করা হয়েছে।")));
    xhr.send(file);
  });
}

const AdminR2Storage = () => {
  const { isAdmin, checking } = useAdminAuth();
  const [overview, setOverview] = useState<R2Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [confirmCorsOpen, setConfirmCorsOpen] = useState(false);
  const [configuringCors, setConfiguringCors] = useState(false);
  const [corsPermissionError, setCorsPermissionError] = useState<string | null>(null);
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchOverview = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const data = await invokeR2<R2Overview>({ action: "overview" });
      setOverview(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "R2-এর তথ্য আনা যায়নি।";
      toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!checking && isAdmin) void fetchOverview();
  }, [checking, isAdmin, fetchOverview]);

  const handleSelectFile = (file: File | undefined) => {
    if (!file) return;
    const validationError = getR2UploadValidationError(file);
    if (validationError) {
      toast.error(validationError);
      if (inputRef.current) inputRef.current.value = "";
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    setUploadProgress(0);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadProgress(0);
    try {
      const signed = await invokeR2<{ uploadUrl: string; key: string; contentType: string }>({
        action: "upload",
        fileName: selectedFile.name,
        size: selectedFile.size,
        contentType: selectedFile.type || "application/octet-stream",
      });
      await putFileWithProgress(signed.uploadUrl, selectedFile, setUploadProgress);
      toast.success("ভিডিও R2-তে আপলোড হয়েছে।");
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await fetchOverview(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "ভিডিও আপলোড হয়নি।";
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  const handleConfigureCors = async () => {
    setConfiguringCors(true);
    setCorsPermissionError(null);
    try {
      await invokeR2<{ configured: boolean }>({ action: "configure-cors", confirm: true });
      toast.success("এই সাইটের জন্য R2 ভিডিও আপলোড চালু হয়েছে।");
      setConfirmCorsOpen(false);
      await fetchOverview(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "R2 upload সেটিংস পরিবর্তন করা যায়নি।";
      const permissionMessage = message.includes("403")
        ? `${message} Cloudflare API token-এ এই account-এর Workers R2 Storage Read ও Edit permission এবং সঠিক bucket access দিন, তারপর সংযোগটি আপডেট করুন।`
        : message;
      setCorsPermissionError(permissionMessage);
      toast.error(permissionMessage);
    } finally {
      setConfiguringCors(false);
    }
  };

  const handleOpenVideo = async (video: R2Video) => {
    const newTab = window.open("about:blank", "_blank");
    if (newTab) {
      newTab.opener = null;
      newTab.document.title = "ভিডিও লিংক তৈরি হচ্ছে…";
    }
    setOpeningKey(video.key);
    try {
      const { downloadUrl } = await invokeR2<{ downloadUrl: string }>({ action: "download", key: video.key });
      if (newTab) newTab.location.replace(downloadUrl);
      else window.location.assign(downloadUrl);
    } catch (error) {
      newTab?.close();
      toast.error(error instanceof Error ? error.message : "ভিডিও লিংক তৈরি হয়নি।");
    } finally {
      setOpeningKey(null);
    }
  };

  if (checking || loading) {
    return (
      <R2AdminSidebar>
        <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">
          <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> তথ্য লোড হচ্ছে…
        </div>
      </R2AdminSidebar>
    );
  }

  const usedBytes = overview?.bucketUsageBytes ?? null;
  const remainingBytes = usedBytes === null ? null : getR2ReferenceRemainingBytes(usedBytes);
  const usagePercent = usedBytes === null ? 0 : Math.min(100, (usedBytes / R2_REFERENCE_STORAGE_BYTES) * 100);

  return (
    <R2AdminSidebar>
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <section className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary"><HardDrive size={15} /></span>
              Cloudflare R2 · {overview?.bucket.name ?? "ভিডিও স্টোরেজ"}
            </p>
            <h1 className="font-display text-3xl">ভিডিও স্টোরেজ</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              আপলোড করা ভিডিও, মোট ব্যবহার এবং স্টোরেজের হিসাব দেখুন।
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void fetchOverview(true)} disabled={refreshing}>
            <RefreshCw className={refreshing ? "animate-spin" : ""} size={14} />
            রিফ্রেশ
          </Button>
        </section>

        <section className="grid gap-3 sm:grid-cols-3" aria-label="R2 storage overview">
          <div className="glass rounded-md p-4">
            <p className="text-xs text-muted-foreground">এই bucket-এ ব্যবহার</p>
            <p className="mt-2 font-display text-2xl">{usedBytes === null ? "—" : formatR2Bytes(usedBytes)}</p>
            {overview?.metricsDate && <p className="mt-1 text-[11px] text-muted-foreground">শেষ মাপ: {new Date(overview.metricsDate).toLocaleString("bn-BD")}</p>}
          </div>
          <div className="glass rounded-md p-4">
            <p className="text-xs text-muted-foreground">২০ GB সূচক অনুযায়ী বাকি</p>
            <p className="mt-2 font-display text-2xl">{remainingBytes === null ? "—" : formatR2Bytes(remainingBytes)}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">শুধু হিসাবের জন্য; আপলোডে কোনো সীমা নয়</p>
          </div>
          <div className="glass rounded-md p-4">
            <p className="text-xs text-muted-foreground">মোট R2 অবজেক্ট</p>
            <p className="mt-2 font-display text-2xl">{overview?.bucketObjectCount === null || overview?.bucketObjectCount === undefined ? "—" : overview.bucketObjectCount.toLocaleString("bn-BD")}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">এই bucket-এর মোট ফাইল</p>
          </div>
        </section>

        <section className="glass rounded-md p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-4 text-xs">
            <span className="font-medium">২০ GB সূচকের তুলনায় ব্যবহার</span>
            <span className="text-muted-foreground">{usedBytes === null ? "প্রকৃত তথ্য নেই" : `${usagePercent.toFixed(1)}%`}</span>
          </div>
          <Progress value={usagePercent} className="h-2" />
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{usedBytes === null ? "Cloudflare মেট্রিক্স পাওয়া যায়নি" : `ব্যবহার ${formatR2Bytes(usedBytes)}`}</span>
            <span>সূচক ২০ GB · আপলোড বন্ধ হবে না</span>
          </div>
          {overview?.note && <p className="mt-3 text-[11px] text-muted-foreground">{overview.note}</p>}
        </section>

        {overview?.metricsError && (
          <section role="alert" className="flex gap-3 border-l-2 border-destructive bg-destructive/5 p-4">
            <ShieldAlert className="mt-0.5 shrink-0 text-destructive" size={18} />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">R2 স্টোরেজ মেট্রিক্স পাওয়া যায়নি</h2>
              <p className="mt-1 break-words text-xs text-muted-foreground">
                {overview.metricsError.status === 403
                  ? "Cloudflare API টোকেনে Analytics Read অনুমতি দিন; account ID-ও মিলিয়ে দেখুন।"
                  : overview.metricsError.details}
              </p>
              {overview.metricsError.status === 403 && <p className="mt-1 text-[11px] text-muted-foreground">Provider: {overview.metricsError.details}</p>}
            </div>
          </section>
        )}

        {overview?.filesError && (
          <section role="alert" className="flex gap-3 border-l-2 border-destructive bg-destructive/5 p-4">
            <ShieldAlert className="mt-0.5 shrink-0 text-destructive" size={18} />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">ভিডিও ফাইলের তালিকা পাওয়া যায়নি</h2>
              <p className="mt-1 break-words text-xs text-muted-foreground">{overview.filesError.status === 403 ? "R2 S3 Access Key-তে এই bucket-এর object list/read অনুমতি দিন এবং bucket নাম যাচাই করুন।" : overview.filesError.details}</p>
              {overview.filesError.status === 403 && <p className="mt-1 text-[11px] text-muted-foreground">Provider: {overview.filesError.details}</p>}
            </div>
          </section>
        )}

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.8fr)]">
          <div className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg">আপলোড করা ভিডিও</h2>
                <p className="text-xs text-muted-foreground">{overview?.videos.length ?? 0}টি পর্যন্ত ফাইল</p>
              </div>
              {overview?.videos.length ? <FileVideo2 size={18} className="text-muted-foreground" /> : null}
            </div>

            {!overview?.videos.length ? (
              <div className="flex min-h-40 flex-col items-center justify-center border-y border-border px-4 text-center">
                <FileVideo2 className="mb-3 text-muted-foreground" size={28} />
                <p className="text-sm font-medium">এখনো কোনো ভিডিও নেই</p>
                <p className="mt-1 text-xs text-muted-foreground">ভিডিও আপলোড করলে এখানে দেখা যাবে।</p>
              </div>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {overview.videos.map((video) => {
                  const fileName = video.key.split("/").pop() || video.key;
                  return (
                    <div key={video.key} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground"><FileVideo2 size={17} /></span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium" title={fileName}>{fileName}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatR2Bytes(video.size)}{video.lastModified ? ` · ${new Date(video.lastModified).toLocaleDateString("bn-BD")}` : ""}
                          </p>
                        </div>
                      </div>
                      <Button type="button" variant="ghost" size="icon" title="অস্থায়ী ভিডিও লিংক খুলুন" aria-label={`${fileName} খুলুন`} onClick={() => void handleOpenVideo(video)} disabled={openingKey === video.key}>
                        {openingKey === video.key ? <LoaderCircle className="animate-spin" /> : <ExternalLink />}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="mb-3">
              <h2 className="font-display text-lg">নতুন ভিডিও আপলোড</h2>
              <p className="text-xs text-muted-foreground">ফাইল সরাসরি আপনার R2 bucket-এ পাঠানো হবে।</p>
            </div>

            {!overview?.uploadAllowed && (
              <div className="mb-4 border-l-2 border-primary bg-primary/5 p-3">
                <p className="text-xs font-medium">R2 bucket-এ এই সাইটের আপলোড অনুমতি এখনো চালু নেই।</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  কেবল এই সাইটের ঠিকানার জন্য PUT/GET/HEAD অনুমতি যোগ হবে; আগের নিয়মগুলো রাখা হবে।
                </p>
                {overview?.corsError && (
                  <p className="mt-1 break-words text-[11px] text-destructive">
                    {overview.corsError.status === 403
                      ? "Cloudflare API token-এ এই account-এর Workers R2 Storage Read ও Edit permission এবং সঠিক bucket access দিন, তারপর সংযোগটি আবার যুক্ত করুন।"
                      : overview.corsError.details}
                    {overview.corsError.status && ` (${overview.corsError.status})`}
                  </p>
                )}
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setConfirmCorsOpen(true)}>
                  এই সাইটের আপলোড চালু করুন
                </Button>
              </div>
            )}

            <div className="space-y-3">
              <input
                ref={inputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.m4v,.mkv,.avi"
                aria-label="ভিডিও ফাইল নির্বাচন করুন"
                className="sr-only"
                onChange={(event) => handleSelectFile(event.currentTarget.files?.[0])}
                disabled={uploading}
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="button" variant="outline" className="w-full sm:flex-1" onClick={() => inputRef.current?.click()} disabled={uploading}>
                  <FileVideo2 size={15} /> ফাইল নির্বাচন
                </Button>
                {selectedFile && <Button type="button" variant="ghost" size="icon" aria-label="নির্বাচিত ফাইল বাদ দিন" onClick={() => { setSelectedFile(null); if (inputRef.current) inputRef.current.value = ""; }} disabled={uploading}><X /></Button>}
              </div>

              {selectedFile && (
                <div className="space-y-2 border-y border-border py-3">
                  <div className="flex items-start justify-between gap-3 text-xs">
                    <span className="min-w-0 break-all font-medium">{selectedFile.name}</span>
                    <span className="shrink-0 text-muted-foreground">{formatR2Bytes(selectedFile.size)}</span>
                  </div>
                  {uploading && <Progress value={uploadProgress} className="h-1.5" />}
                  {uploading && <p className="text-[11px] text-muted-foreground">{uploadProgress}% পাঠানো হয়েছে</p>}
                </div>
              )}

              <Button type="button" className="w-full" onClick={() => void handleUpload()} disabled={!selectedFile || uploading || !overview?.uploadAllowed}>
                {uploading ? <LoaderCircle className="animate-spin" /> : <Upload />}
                {uploading ? "আপলোড হচ্ছে…" : "R2-তে আপলোড"}
              </Button>
              <p className="text-[11px] text-muted-foreground">
                একবারে সর্বোচ্চ ৫ GiB। ২০ GB সূচক পূর্ণ হলেও আপলোড বন্ধ হবে না। Cloudflare-এর স্টোরেজ ও অনুরোধের খরচ প্রযোজ্য হতে পারে।
              </p>
            </div>
          </div>
        </section>
      </div>

      <AlertDialog open={confirmCorsOpen} onOpenChange={setConfirmCorsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>এই সাইটের ভিডিও আপলোড চালু করবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              নির্বাচিত R2 bucket-এর নিয়মে শুধু এই সাইটের জন্য ভিডিও PUT, GET ও HEAD অনুমতি যোগ হবে। পুরোনো নিয়মগুলো অক্ষত থাকবে। এই সেটিং bucket-এর browser access-এ প্রভাব ফেলে; R2-র storage ও request usage-এ Cloudflare চার্জ প্রযোজ্য হতে পারে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          {corsPermissionError && <p role="alert" className="break-words text-sm text-destructive">{corsPermissionError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={configuringCors} onClick={() => setCorsPermissionError(null)}>এখন নয়</AlertDialogCancel>
            <Button type="button" onClick={() => void handleConfigureCors()} disabled={configuringCors}>
              {configuringCors && <LoaderCircle className="animate-spin" />}
              {configuringCors ? "চালু হচ্ছে…" : "CORS নিয়ম যোগ করুন"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </R2AdminSidebar>
  );
};

export default AdminR2Storage;