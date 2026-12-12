import { describe, expect, it } from "vitest";
import { getExistingVideoContentType, normalizeMovieGenre, validateExistingMovieInput } from "../../supabase/functions/r2-storage-manager/r2-catalog";

const valid = {
  key: "videos/legacy-film.mp4",
  title: "পুরোনো সিনেমা",
  description: "",
  posterUrl: "",
  isPremium: false,
};

describe("existing R2 movie catalog import", () => {
  it("accepts a valid video file and catalog metadata", () => {
    expect(validateExistingMovieInput(valid)).toBeNull();
  });

  it("only accepts supported files in the video folder", () => {
    expect(validateExistingMovieInput({ ...valid, key: "images/poster.jpg" })).toContain("ঠিকানা");
    expect(validateExistingMovieInput({ ...valid, key: "videos/document.txt" })).toContain("সমর্থিত ভিডিও");
    expect(validateExistingMovieInput({ ...valid, key: "videos/../private.mp4" })).toContain("ঠিকানা");
  });

  it("requires a bounded title and safe HTTPS poster URL", () => {
    expect(validateExistingMovieInput({ ...valid, title: " " })).toContain("মুভির নাম");
    expect(validateExistingMovieInput({ ...valid, posterUrl: "http://example.com/poster.jpg" })).toContain("HTTPS");
  });

  it("uses a playable video content type when old bucket files lack one", () => {
    expect(getExistingVideoContentType("videos/old.mp4", "application/octet-stream")).toBe("video/mp4");
    expect(getExistingVideoContentType("videos/old.webm", null)).toBe("video/webm");
    expect(getExistingVideoContentType("videos/old.mov", "video/quicktime; codecs=avc1")).toBe("video/quicktime");
  });

  it("accepts an optional bounded movie genre and rejects an oversized one", () => {
    expect(validateExistingMovieInput({ ...valid, genre: "Action" })).toBeNull();
    expect(validateExistingMovieInput({ ...valid, genre: "" })).toBeNull();
    expect(validateExistingMovieInput({ ...valid, genre: null })).toBeNull();
    expect(validateExistingMovieInput({ ...valid, genre: "x".repeat(101) })).toContain("জনরা");
    expect(validateExistingMovieInput({ ...valid, genre: 42 })).toContain("জনরা");
  });

  it("normalizes a movie genre label, blank means unassigned", () => {
    expect(normalizeMovieGenre(" Action ")).toBe("Action");
    expect(normalizeMovieGenre("")).toBeNull();
    expect(normalizeMovieGenre("   ")).toBeNull();
    expect(normalizeMovieGenre(null)).toBeNull();
    expect(normalizeMovieGenre(undefined)).toBeNull();
  });
});