export interface HomeBannerSelectable {
  isHomeBanner?: boolean;
}

export function filterHomeBannerSeries<T extends HomeBannerSelectable>(series: readonly T[]): T[] {
  return series.filter((item) => item.isHomeBanner === true);
}