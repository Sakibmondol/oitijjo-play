export interface SummaryInput {
  title: string;
  genres: string[];
  releaseDate: string;
  status: "Running" | "Completed";
  rating: number;
  seasons: Array<{
    title: string;
    episodes: Array<{ title: string; duration: string; isPremium: boolean }>;
  }>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const boundedString = (value: unknown, maxLength: number): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;

export function parseSummaryInput(value: unknown): SummaryInput | null {
  if (!isRecord(value)) return null;
  if (!boundedString(value.title, 150) || !boundedString(value.releaseDate, 40)) return null;
  if (value.status !== "Running" && value.status !== "Completed") return null;
  if (typeof value.rating !== "number" || !Number.isFinite(value.rating) || value.rating < 0 || value.rating > 5) return null;
  if (!Array.isArray(value.genres) || value.genres.length > 15 || !value.genres.every((genre) => boundedString(genre, 50))) return null;
  if (!Array.isArray(value.seasons) || value.seasons.length > 20) return null;

  const seasons: SummaryInput["seasons"] = [];
  let episodeCount = 0;
  for (const season of value.seasons) {
    if (!isRecord(season) || !boundedString(season.title, 100) || !Array.isArray(season.episodes)) return null;
    episodeCount += season.episodes.length;
    if (episodeCount > 100) return null;

    const episodes: SummaryInput["seasons"][number]["episodes"] = [];
    for (const episode of season.episodes) {
      if (!isRecord(episode) || !boundedString(episode.title, 150) || !boundedString(episode.duration, 40)) return null;
      if (typeof episode.isPremium !== "boolean") return null;
      episodes.push({ title: episode.title.trim(), duration: episode.duration.trim(), isPremium: episode.isPremium });
    }
    seasons.push({ title: season.title.trim(), episodes });
  }

  return {
    title: value.title.trim(),
    genres: value.genres.map((genre) => genre.trim()),
    releaseDate: value.releaseDate.trim(),
    status: value.status,
    rating: value.rating,
    seasons,
  };
}