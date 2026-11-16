import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseSummaryInput } from "./input.ts";

Deno.test("accepts a bounded Bengali series summary request", () => {
  const parsed = parseSummaryInput({
    title: "নীল দরজা",
    genres: ["Drama"],
    releaseDate: "2025-01-01",
    status: "Running",
    rating: 4.5,
    seasons: [{ title: "সিজন ১", episodes: [{ title: "প্রথম দিন", duration: "৪৫ মিনিট", isPremium: false }] }],
  });
  assertEquals(parsed?.title, "নীল দরজা");
  assertEquals(parsed?.seasons[0]?.episodes[0]?.title, "প্রথম দিন");
});

Deno.test("rejects out-of-range ratings and oversized episode lists", () => {
  const base = {
    title: "নীল দরজা",
    genres: [],
    releaseDate: "2025-01-01",
    status: "Running",
    rating: 4,
    seasons: [],
  };
  assertEquals(parseSummaryInput({ ...base, rating: 5.1 }), null);
  assertEquals(parseSummaryInput({ ...base, seasons: [{ title: "সিজন ১", episodes: Array.from({ length: 101 }, () => ({ title: "পর্ব", duration: "৩০ মিনিট", isPremium: false })) }] }), null);
});