import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminAuth } from "@/lib/admin-auth";

const MAX_BYTES = 5 * 1024 * 1024;

/** Admin-only thumbnail picker: uploads the image to the public `images` bucket and returns its URL. */
export function PosterUpload({ value, onChange, disabled, id }: { value: string; onChange: (url: string) => void; disabled?: boolean; id?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("শুধু ছবি ফাইল দিন।"); return; }
    if (file.size > MAX_BYTES) { toast.error("ছবি ৫ MB-এর কম হতে হবে।"); return; }
    setUploading(true);
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `posters/${crypto.randomUUID()}.${ext}`;
      const { error } = await adminAuth.storage.from("images").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      onChange(adminAuth.storage.from("images").getPublicUrl(path).data.publicUrl);
      toast.success("থাম্বনেইল আপলোড হয়েছে।");
    } catch (e) {
      toast.error(e instanceof Error ? `ছবি আপলোড হয়নি: ${e.message}` : "ছবি আপলোড হয়নি।");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex items-center gap-3">
      <div className="grid h-16 w-12 shrink-0 place-items-center overflow-hidden rounded bg-secondary">
        {value ? <img src={value} alt="থাম্বনেইল" className="h-full w-full object-cover" /> : <ImagePlus size={16} className="text-muted-foreground" />}
      </div>
      <input ref={inputRef} id={id} type="file" accept="image/*" className="sr-only" aria-label="থাম্বনেইল ছবি নির্বাচন করুন" onChange={(e) => void handleFile(e.currentTarget.files?.[0])} disabled={disabled || uploading} />
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={disabled || uploading}>
        {uploading ? <LoaderCircle className="animate-spin" size={14} /> : <ImagePlus size={14} />} {uploading ? "আপলোড হচ্ছে…" : value ? "ছবি বদলান" : "ছবি আপলোড"}
      </Button>
      {value && !uploading && <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="থাম্বনেইল সরান" onClick={() => onChange("")} disabled={disabled}><X size={14} /></Button>}
    </div>
  );
}
