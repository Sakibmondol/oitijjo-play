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

export const createSummarySourceKey = (input: SummaryInput) => JSON.stringify(input);