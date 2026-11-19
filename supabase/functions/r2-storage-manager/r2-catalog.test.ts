import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { getExistingVideoContentType, validateExistingMovieInput } from "./r2-catalog.ts";

const valid = {
  key: "videos/legacy-film.mp4",
  title: "পুরোনো সিনেমা",
  description: "",
  posterUrl: "",
  isPremium: false,
};

Deno.test("accepts valid existing video metadata", () => {
  assertEquals(validateExistingMovieInput(valid), null);
});

Deno.test("only imports supported video objects under videos/", () => {
  assertStringIncludes(validateExistingMovieInput({ ...valid, key: "images/poster.jpg" }) ?? "", "ঠিকানা");
  assertStringIncludes(validateExistingMovieInput({ ...valid, key: "videos/document.txt" }) ?? "", "সমর্থিত ভিডিও");
  assertStringIncludes(validateExistingMovieInput({ ...valid, key: "videos/../private.mp4" }) ?? "", "ঠিকানা");
});

Deno.test("validates movie title and secure poster URL", () => {
  assertStringIncludes(validateExistingMovieInput({ ...valid, title: " " }) ?? "", "মুভির নাম");
  assertStringIncludes(validateExistingMovieInput({ ...valid, posterUrl: "http://example.com/poster.jpg" }) ?? "", "HTTPS");
});

Deno.test("uses a playable video content type when bucket metadata is missing", () => {
  assertEquals(getExistingVideoContentType("videos/old.mp4", "application/octet-stream"), "video/mp4");
  assertEquals(getExistingVideoContentType("videos/old.webm", null), "video/webm");
  assertEquals(getExistingVideoContentType("videos/old.mov", "video/quicktime; codecs=avc1"), "video/quicktime");
});