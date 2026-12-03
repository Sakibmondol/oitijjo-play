export type EpisodeDraft = {
  fileIndex: number;
  episodeNumber: number | null;
  title: string;
  description: string;
  bestFrame: number;
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const toLatinDigits = (value: string) => value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));

/** Reads an episode number from a file name such as "S01E05", "Ep-5", "Episode 05" or "পর্ব ৫". */
export function episodeNumberFromFileName(fileName: string): number | null {
  const name = toLatinDigits(fileName.replace(/\.[a-z0-9]+$/i, ""));
  const patterns = [/s\d{1,2}\s*[._-]?\s*e(\d{1,4})/i, /(?:episode|ep|e|পর্ব|এপিসোড)\s*[._#-]?\s*(\d{1,4})/i];
  for (const pattern of patterns) {
    const match = name.match(pattern);
    if (match) return Number(match[1]);
  }
  const numbers = name.match(/\d{1,4}/g);
  return numbers && numbers.length === 1 ? Number(numbers[0]) : null;
}

/** Orders drafts by episode number; drafts without one keep their file order after numbered ones. */
export function orderDrafts<T extends { episodeNumber: number | null; fileIndex: number }>(drafts: T[]): T[] {
  return [...drafts].sort((a, b) => {
    if (a.episodeNumber !== null && b.episodeNumber !== null && a.episodeNumber !== b.episodeNumber) return a.episodeNumber - b.episodeNumber;
    if (a.episodeNumber === null && b.episodeNumber !== null) return 1;
    if (a.episodeNumber !== null && b.episodeNumber === null) return -1;
    return a.fileIndex - b.fileIndex;
  });
}

export function formatEpisodeDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/**
 * Places approved episodes into a season at their episode number (1-based slot).
 * Empty placeholder rows are dropped; an existing row at a slot is replaced only if it has no video yet.
 */
export function mergeApprovedEpisodes<E extends { title: string; videoUrl: string; r2MovieId: string; b2MovieId: string }>(
  existing: E[], approved: { episodeNumber: number; episode: E }[],
): E[] {
  const result: (E | undefined)[] = existing.filter((ep) => ep.title.trim() || ep.videoUrl || ep.r2MovieId || ep.b2MovieId);
  const leftovers: E[] = [];
  for (const { episodeNumber, episode } of [...approved].sort((a, b) => a.episodeNumber - b.episodeNumber)) {
    const slot = episodeNumber - 1;
    const current = result[slot];
    if (slot >= 0 && slot < 500 && (!current || (!current.videoUrl && !current.r2MovieId && !current.b2MovieId))) result[slot] = episode;
    else leftovers.push(episode);
  }
  return [...result.filter((ep): ep is E => Boolean(ep)), ...leftovers];
}
