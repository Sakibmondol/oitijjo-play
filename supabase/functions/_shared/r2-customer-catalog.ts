export type CustomerMovie = {
  id: string;
  title: string;
  description: string;
  poster_url: string;
  file_size: number;
  is_premium: boolean;
  // Admin-assigned genre label (null when unassigned). Display grouping
  // only — the file stays in whichever storage it was uploaded to.
  genre: string | null;
  uploaded_at: string;
};

export function toCustomerMovie(row: Record<string, unknown>): CustomerMovie {
  const fileSize = Number(row.file_size);
  return {
    id: typeof row.id === "string" ? row.id : "",
    title: typeof row.title === "string" ? row.title : "",
    description: typeof row.description === "string" ? row.description : "",
    poster_url: typeof row.poster_url === "string" ? row.poster_url : "",
    file_size: Number.isSafeInteger(fileSize) && fileSize >= 0 ? fileSize : 0,
    is_premium: row.is_premium === true,
    genre: typeof row.genre === "string" && row.genre.trim() ? row.genre.trim() : null,
    uploaded_at: typeof row.uploaded_at === "string" ? row.uploaded_at : "",
  };
}
// Episode uploads live in the same storage catalog as standalone movies
// (episodes link to catalog rows), so the customer movie listing must drop
// every catalog item that is linked as a series episode. Storage stays
// combined; only the customer panel separates movies from drama/series.
export function excludeEpisodeMovies<T extends { id: string }>(
  movies: T[],
  episodeMovieIds: Iterable<string | null | undefined>,
): T[] {
  const episodeIds = new Set(
    [...episodeMovieIds].filter((id): id is string => typeof id === "string" && id !== ""),
  );
  if (episodeIds.size === 0) return movies;
  return movies.filter((movie) => !episodeIds.has(movie.id));
}
