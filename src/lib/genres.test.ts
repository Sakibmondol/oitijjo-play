import { describe, expect, it } from "vitest";
import { collectGenres, hasGenre, seriesInGenre } from "./genres";

const series = [
  { id: "1", genre: ["Drama", "Romance"] },
  { id: "2", genre: ["drama "] },
  { id: "3", genre: ["DRAMA", "Action"] },
  { id: "4", genre: [] },
  { id: "5", genre: ["  "] },
];

describe("genre grouping", () => {
  it("merges case/whitespace spellings of one genre into a single group", () => {
    expect(collectGenres(series)).toEqual([
      { key: "drama", label: "Drama" },
      { key: "romance", label: "Romance" },
      { key: "action", label: "Action" },
    ]);
  });

  it("matches a series to its genre regardless of admin spelling", () => {
    expect(hasGenre(series[1], "Drama")).toBe(true);
    expect(hasGenre(series[2], " drama")).toBe(true);
    expect(hasGenre(series[3], "Drama")).toBe(false);
    expect(hasGenre(series[0], "")).toBe(false);
  });

  it("returns only the series assigned to the genre", () => {
    expect(seriesInGenre(series, "Drama").map((s) => s.id)).toEqual(["1", "2", "3"]);
    expect(seriesInGenre(series, "Action").map((s) => s.id)).toEqual(["3"]);
  });
});
