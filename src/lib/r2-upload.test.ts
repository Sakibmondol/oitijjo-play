import { describe, expect, it } from "vitest";
import { getR2PartRanges, getR2UploadedBytes } from "./r2-upload";
import { createMultipartInitiationUrl } from "../../supabase/functions/r2-storage-manager/r2-catalog";

describe("R2 multipart upload ranges", () => {
  it("includes the uploads query parameter when starting a multipart session", () => {
    const url = createMultipartInitiationUrl("https://example.r2.cloudflarestorage.com/bucket/videos/movie.mp4");
    expect(url.searchParams.has("uploads")).toBe(true);
    expect(url.searchParams.has("uploadId")).toBe(false);
  });

  it("splits a 150-byte file into ordered, non-overlapping parts", () => {
    expect(getR2PartRanges(150, 64)).toEqual([
      { partNumber: 1, start: 0, end: 64 },
      { partNumber: 2, start: 64, end: 128 },
      { partNumber: 3, start: 128, end: 150 },
    ]);
  });

  it("does not produce upload parts for empty or unsafe inputs", () => {
    expect(getR2PartRanges(0, 64)).toEqual([]);
    expect(getR2PartRanges(10, 0)).toEqual([]);
    expect(getR2PartRanges(Number.MAX_SAFE_INTEGER + 1, 64)).toEqual([]);
  });

  it("counts only valid positive integer bytes for persisted upload parts", () => {
    expect(getR2UploadedBytes([{ size: 64 }, { size: 32 }, { size: -10 }, { size: 1.5 }])).toBe(96);
  });
});