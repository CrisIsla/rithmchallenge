/** A tap further than this (in seconds) from a click does not belong to it. */
export const MATCH_WINDOW = 0.25;
const MIN_MATCHES = 6;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Measures how far a player's taps land from the clicks they were following.
 * Returns the median offset in milliseconds (positive = taps come late), or
 * null when too few clicks were answered to trust the result.
 */
export function measureOffsetMs(clicks: readonly number[], taps: readonly number[]): number | null {
  const offsets: number[] = [];
  for (const click of clicks) {
    let best: number | null = null;
    for (const tap of taps) {
      const offset = tap - click;
      if (Math.abs(offset) <= MATCH_WINDOW && (best === null || Math.abs(offset) < Math.abs(best))) {
        best = offset;
      }
    }
    if (best !== null) offsets.push(best);
  }
  return offsets.length < MIN_MATCHES ? null : Math.round(median(offsets) * 1000);
}
