export interface SeriesTargetedAd {
  series_id?: string | null;
}

const seriesAdPositions = new Set(["player_top", "player_bottom", "sidebar"]);

export function filterAdsForSeries<T extends SeriesTargetedAd>(ads: readonly T[], seriesId?: string | null): T[] {
  return ads.filter((ad) => ad.series_id == null || (seriesId != null && ad.series_id === seriesId));
}

export function canTargetSeriesAtPosition(position: string): boolean {
  return seriesAdPositions.has(position);
}