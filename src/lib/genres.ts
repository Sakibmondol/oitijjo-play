// Admins type genres as free text in the series form ("Drama", "drama ",
// "DRAMA" are all the same genre to them). Customer genre sections must
// group those spellings into one place instead of splitting a genre into
// several near-duplicate categories.
export const genreKey = (genre: string): string => genre.trim().toLowerCase();

export interface GenreGroup {
  /** Normalized key used for matching. */
  key: string;
  /** First spelling seen, used as the display label. */
  label: string;
}

export function collectGenres(series: { genre: string[] }[]): GenreGroup[] {
  const groups = new Map<string, GenreGroup>();
  for (const item of series) {
    for (const genre of item.genre ?? []) {
      const key = genreKey(genre);
      if (key && !groups.has(key)) groups.set(key, { key, label: genre.trim() });
    }
  }
  return [...groups.values()];
}

export function hasGenre(item: { genre: string[] }, genre: string): boolean {
  const key = genreKey(genre);
  return key !== "" && (item.genre ?? []).some((g) => genreKey(g) === key);
}

export function seriesInGenre<T extends { genre: string[] }>(series: T[], genre: string): T[] {
  return series.filter((item) => hasGenre(item, genre));
}
