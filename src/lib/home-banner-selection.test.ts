import { describe, expect, it } from "vitest";
import { filterHomeBannerSeries } from "./home-banner-selection";

describe("home banner series selection", () => {
  it("shows only series explicitly selected for the banner", () => {
    const series = [
      { id: "selected", isHomeBanner: true },
      { id: "not-selected", isHomeBanner: false },
      { id: "existing-record", isHomeBanner: undefined },
    ];

    expect(filterHomeBannerSeries(series).map((item) => item.id)).toEqual(["selected"]);
    expect(filterHomeBannerSeries(series.slice(1))).toEqual([]);
  });
});