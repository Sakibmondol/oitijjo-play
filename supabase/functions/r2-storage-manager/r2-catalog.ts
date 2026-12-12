const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "mkv", "avi"]);
const VIDEO_CONTENT_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
};

export type ExistingMovieInput = {
  key: unknown;
  title: unknown;
  description: unknown;
  posterUrl: unknown;
  isPremium: unknown;
  genre?: unknown;
};

// Movie genre is one free-text label the admin assigns (e.g. "Action").
// Blank means unassigned; it only groups the customer panel, the file
// stays in whichever storage it was uploaded to.
export function normalizeMovieGenre(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 100) : null;
}

export function createMultipartInitiationUrl(objectUrl: string): URL {
  const url = new URL(objectUrl);
  url.searchParams.set("uploads", "");
  return url;
}

export function validateExistingMovieInput(input: ExistingMovieInput): string | null {
  if (typeof input.key !== "string" || input.key.length > 1024 || !input.key.startsWith("videos/")
    || input.key.includes("\\") || input.key.split("/").some((part) => part === ".." || part === ".")) {
    return "নির্বাচিত ভিডিও ফাইলের ঠিকানা সঠিক নয়।";
  }
  const filename = input.key.split("/").pop() ?? "";
  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  if (!filename || !VIDEO_EXTENSIONS.has(extension)) return "শুধু সমর্থিত ভিডিও ফাইল catalog-এ যোগ করা যাবে।";
  if (typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 255) return "মুভির নাম ১ থেকে ২৫৫ অক্ষরের মধ্যে দিন।";
  if (typeof input.description !== "string" || input.description.length > 5000) return "বর্ণনা সর্বোচ্চ ৫,০০০ অক্ষরের হতে পারে।";
  if (typeof input.posterUrl !== "string" || input.posterUrl.length > 2048) return "Poster URL সর্বোচ্চ ২,০৪৮ অক্ষরের হতে পারে।";
  if (input.posterUrl.trim()) {
    try {
      const poster = new URL(input.posterUrl.trim());
      if (poster.protocol !== "https:" || poster.username || poster.password) return "Poster URL অবশ্যই নিরাপদ HTTPS ঠিকানা হতে হবে।";
    } catch {
      return "Poster URL বৈধ নয়।";
    }
  }
  if (typeof input.isPremium !== "boolean") return "VIP সেটিংস সঠিক নয়।";
  if (input.genre !== undefined && input.genre !== null
    && (typeof input.genre !== "string" || input.genre.trim().length > 100)) {
    return "জনরা সর্বোচ্চ ১০০ অক্ষরের হতে পারে।";
  }
  return null;
}

export function getExistingVideoContentType(key: string, bucketContentType: string | null): string {
  const reportedType = bucketContentType?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (reportedType.startsWith("video/")) return reportedType.slice(0, 127);
  const extension = key.split("/").pop()?.split(".").pop()?.toLowerCase() ?? "";
  return VIDEO_CONTENT_TYPES[extension] ?? "video/mp4";
}