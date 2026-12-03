import { describe, expect, it } from "vitest";
import { episodeNumberFromFileName, mergeApprovedEpisodes, orderDrafts } from "./bulk-episode-draft";

describe("episodeNumberFromFileName", () => {
  it("reads common episode patterns", () => {
    expect(episodeNumberFromFileName("Show.S01E07.720p.mp4")).toBe(7);
    expect(episodeNumberFromFileName("my_series_ep-12.mp4")).toBe(12);
    expect(episodeNumberFromFileName("পর্ব ৫.mp4")).toBe(5);
    expect(episodeNumberFromFileName("video.mp4")).toBeNull();
  });
});

describe("orderDrafts", () => {
  it("sorts by episode number, unknown numbers last", () => {
    const sorted = orderDrafts([{ fileIndex: 0, episodeNumber: 3 }, { fileIndex: 1, episodeNumber: null }, { fileIndex: 2, episodeNumber: 1 }]);
    expect(sorted.map((d) => d.fileIndex)).toEqual([2, 0, 1]);
  });
});

describe("mergeApprovedEpisodes", () => {
  const ep = (title: string, r2MovieId = "") => ({ title, videoUrl: "", r2MovieId, b2MovieId: "" });
  it("puts episodes at their number and never overwrites one that already has a video", () => {
    const merged = mergeApprovedEpisodes([ep("পর্ব ১", "old"), ep("")], [{ episodeNumber: 2, episode: ep("পর্ব ২", "a") }, { episodeNumber: 1, episode: ep("নতুন ১", "b") }]);
    expect(merged.map((e) => e.title)).toEqual(["পর্ব ১", "পর্ব ২", "নতুন ১"]);
  });
});
