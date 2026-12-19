/** Tiles per second for a walk of `tiles` tiles: brisk nearby, very fast across the campus. */
export function travelSpeed(tiles: number): number {
  return Math.min(36, Math.max(14, tiles / 2));
}
