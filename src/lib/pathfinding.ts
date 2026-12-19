export interface Tile {
  x: number;
  z: number;
}

const NEIGHBOURS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;

/**
 * A* over a tile grid with diagonal moves (never cutting a blocked corner).
 * Returns the tiles after `from` up to `to`; [] if already there; null if unreachable.
 */
export function findPath(
  from: Tile,
  to: Tile,
  width: number,
  depth: number,
  isBlocked: (x: number, z: number) => boolean,
): Tile[] | null {
  const free = (x: number, z: number) => x >= 0 && z >= 0 && x < width && z < depth && !isBlocked(x, z);
  if (!free(to.x, to.z)) return null;

  const index = (t: Tile) => t.z * width + t.x;
  const estimate = (t: Tile) => {
    const dx = Math.abs(t.x - to.x);
    const dz = Math.abs(t.z - to.z);
    return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
  };
  const cost = new Map<number, number>([[index(from), 0]]);
  const previous = new Map<number, Tile>();
  const closed = new Set<number>();
  const open: { tile: Tile; score: number }[] = [{ tile: from, score: estimate(from) }];

  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].score < open[best].score) best = i;
    const { tile } = open.splice(best, 1)[0];

    if (tile.x === to.x && tile.z === to.z) {
      const path: Tile[] = [];
      let step: Tile | undefined = tile;
      while (step && index(step) !== index(from)) {
        path.unshift(step);
        step = previous.get(index(step));
      }
      return path;
    }
    if (closed.has(index(tile))) continue;
    closed.add(index(tile));

    for (const [dx, dz] of NEIGHBOURS) {
      const next = { x: tile.x + dx, z: tile.z + dz };
      if (!free(next.x, next.z)) continue;
      if (dx !== 0 && dz !== 0 && (!free(tile.x + dx, tile.z) || !free(tile.x, tile.z + dz))) continue;
      const nextCost = cost.get(index(tile))! + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1);
      if (nextCost < (cost.get(index(next)) ?? Infinity)) {
        cost.set(index(next), nextCost);
        previous.set(index(next), tile);
        open.push({ tile: next, score: nextCost + estimate(next) });
      }
    }
  }
  return null;
}
