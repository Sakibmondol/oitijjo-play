export const R2_REFERENCE_STORAGE_BYTES = 20_000_000_000;
export const R2_MAX_SINGLE_UPLOAD_BYTES = 5 * 1024 ** 3;

const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "mkv", "avi"]);

export function getR2ReferenceRemainingBytes(usedBytes: number): number {
  if (!Number.isFinite(usedBytes) || usedBytes < 0) return R2_REFERENCE_STORAGE_BYTES;
  return Math.max(0, R2_REFERENCE_STORAGE_BYTES - usedBytes);
}

export function getR2UploadValidationError(file: { name: string; size: number; type: string }): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!VIDEO_EXTENSIONS.has(extension)) {
    return "শুধু ভিডিও ফাইল আপলোড করা যাবে।";
  }
  if (file.size <= 0) return "খালি ফাইল আপলোড করা যাবে না।";
  if (file.size > R2_MAX_SINGLE_UPLOAD_BYTES) return "একটি আপলোড সর্বোচ্চ ৫ GiB হতে পারে।";
  return null;
}

export function formatR2FunctionError(error: { error?: string; status?: number; details?: string; requiredPermission?: string }): string {
  return [
    error.error,
    error.status ? `(${error.status})` : undefined,
    error.requiredPermission,
    error.details,
  ].filter(Boolean).join(" — ");
}

export function formatR2Bytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** unitIndex;
  return `${value.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`;
}