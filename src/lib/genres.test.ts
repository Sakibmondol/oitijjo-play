import { describe, expect, it } from "vitest";
import { collectGenres, collectMovieGenres, hasGenre, mergeGenreGroups, movieHasGenre, moviesInGenre, seriesInGenre } from "./genres";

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

describe("movie genre grouping", () => {
  const movies = [
    { id: "m1", genre: "Action" },
    { id: "m2", genre: " action " },
    { id: "m3", genre: "Drama" },
    { id: "m4", genre: null },
    { id: "m5", genre: "" },
    { id: "m6" },
  ];

  it("merges movie genre spellings and skips unassigned movies", () => {
    expect(collectMovieGenres(movies)).toEqual([
      { key: "action", label: "Action" },
      { key: "drama", label: "Drama" },
    ]);
  });

  it("returns only the movies assigned to the genre, whatever storage they live in", () => {
    expect(moviesInGenre(movies, "ACTION").map((m) => m.id)).toEqual(["m1", "m2"]);
    expect(moviesInGenre(movies, "Drama").map((m) => m.id)).toEqual(["m3"]);
    expect(movieHasGenre(movies[3], "Action")).toBe(false);
    expect(movieHasGenre(movies[0], "")).toBe(false);
  });

  it("merges series and movie genre groups into one category list", () => {
    expect(mergeGenreGroups(collectGenres(series), collectMovieGenres(movies))).toEqual([
      { key: "drama", label: "Drama" },
      { key: "romance", label: "Romance" },
      { key: "action", label: "Action" },
    ]);
  });
});
