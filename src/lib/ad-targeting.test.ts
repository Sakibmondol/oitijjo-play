import { describe, expect, it } from "vitest";
import { canTargetSeriesAtPosition, filterAdsForSeries } from "./ad-targeting";

const ads = [
  { id: "global", series_id: null },
  { id: "series-a", series_id: "series-a" },
  { id: "series-b", series_id: "series-b" },
];

describe("series-targeted ads", () => {
  it("keeps unassigned ads global and hides series-specific ads from the homepage", () => {
    expect(filterAdsForSeries(ads).map((ad) => ad.id)).toEqual(["global"]);
  });

  it("shows global ads and only the matching series ad on a series page", () => {
    expect(filterAdsForSeries(ads, "series-a").map((ad) => ad.id)).toEqual(["global", "series-a"]);
  });

  it("allows series targeting only in series-page placements", () => {
    expect(canTargetSeriesAtPosition("player_top")).toBe(true);
    expect(canTargetSeriesAtPosition("player_bottom")).toBe(true);
    expect(canTargetSeriesAtPosition("sidebar")).toBe(true);
    expect(canTargetSeriesAtPosition("homepage_top")).toBe(false);
  });
});