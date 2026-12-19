import type { MethodSummary, ServiceSummary } from "@/types/catalog";
import { findPath, type Tile } from "./pathfinding";

/** One server inside a planet; the rows curve around the middle (0, 0). */
export interface Station {
  method: MethodSummary;
  x: number;
  /** Height of the floor below the server. */
  y: number;
  z: number;
  /** Turned towards the middle. */
  rotation: number;
  /** Where the developer stands to use it. */
  stand: Tile;
}

export interface PlanetInterior {
  stations: Station[];
  /** Distance of every row of servers from the middle. */
  rows: number[];
  /** How far from the middle the developer can walk. */
  walkRadius: number;
}

export const SPAWN: Tile = { x: 2.6, z: 1.4 };
/** In front of the middle, so the bubble above it does not cover the servers. */
export const HOLOGRAM_SPOT: Tile = { x: 0, z: 2.7 };
export const SHIP_SPOT: Tile = { x: 6, z: 3.6 };

const FIRST_ROW = 7.6;
const ROW_GAP = 4.4;
/** Distance between neighbouring servers; leaves a gap to run through. */
const SPACING = 2.6;
const MAX_SPACING = 3.8;
/** Servers stand on the far side only, so they never block the view. */
const SPAN = (170 * Math.PI) / 180;
const STAND_DISTANCE = 1.6;

const capacityOf = (radius: number) => Math.floor((SPAN * radius) / SPACING) + 1;

/** The ground is level in the middle and curves up towards the shell, so back rows look over front ones. */
export function groundHeight(radius: number): number {
  if (radius <= 5) return 0;
  return radius < 12 ? 0.03 * (radius - 5) ** 2 : 1.47 + 0.42 * (radius - 12);
}

export function buildPlanetInterior(service: ServiceSummary): PlanetInterior {
  const { methods } = service;
  const rows = [FIRST_ROW];
  const total = () => rows.reduce((sum, radius) => sum + capacityOf(radius), 0);
  while (total() < methods.length) rows.push(FIRST_ROW + rows.length * ROW_GAP);

  const fill = methods.length / total();
  const stations: Station[] = [];
  rows.forEach((radius, row) => {
    const left = methods.length - stations.length;
    const count = row === rows.length - 1 ? left : Math.min(left, Math.ceil(capacityOf(radius) * fill));
    const step = count > 1 ? Math.min(SPAN / (count - 1), MAX_SPACING / radius) : 0;
    for (let i = 0; i < count; i++) {
      const angle = (i - (count - 1) / 2) * step;
      const at = (distance: number): Tile => ({ x: Math.sin(angle) * distance, z: -Math.cos(angle) * distance });
      stations.push({
        method: methods[stations.length],
        ...at(radius),
        y: groundHeight(radius),
        rotation: -angle,
        stand: at(radius - STAND_DISTANCE),
      });
    }
  });
  return { stations, rows, walkRadius: rows[rows.length - 1] + 1.5 };
}

/** Grid cells per world unit for path finding. */
const CELLS = 2;
const RACK_CLEARANCE = 0.95;

const isBlocked = ({ stations, walkRadius }: PlanetInterior, x: number, z: number) =>
  Math.hypot(x, z) > walkRadius ||
  Math.hypot(x - HOLOGRAM_SPOT.x, z - HOLOGRAM_SPOT.z) < 1.5 ||
  Math.hypot(x - SHIP_SPOT.x, z - SHIP_SPOT.z) < 1.9 ||
  stations.some((s) => Math.hypot(x - s.x, z - s.z) < RACK_CLEARANCE);

function isStraightWayFree(interior: PlanetInterior, from: Tile, to: Tile): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.2);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isBlocked(interior, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false;
  }
  return true;
}

/** Way around servers, hologram and ship with as few turns as possible; null if `to` cannot be reached. */
export function findInteriorPath(interior: PlanetInterior, from: Tile, to: Tile): Tile[] | null {
  if (isBlocked(interior, to.x, to.z)) return null;
  const half = Math.ceil(interior.walkRadius * CELLS);
  const toCell = (p: Tile): Tile => ({ x: Math.round(p.x * CELLS) + half, z: Math.round(p.z * CELLS) + half });
  const fromCell = (c: Tile): Tile => ({ x: (c.x - half) / CELLS, z: (c.z - half) / CELLS });
  const size = half * 2 + 1;
  const goal = toCell(to);
  const cells = findPath(toCell(from), goal, size, size, (x, z) => {
    // The exact goal is free, even if the centre of its cell is not.
    if (x === goal.x && z === goal.z) return false;
    const point = fromCell({ x, z });
    return isBlocked(interior, point.x, point.z);
  });
  if (!cells) return null;

  const points = [...cells.slice(0, -1).map(fromCell), to];
  const path: Tile[] = [];
  let at = from;
  for (let next = 0; next < points.length; next++) {
    for (let far = points.length - 1; far > next; far--) {
      if (!isStraightWayFree(interior, at, points[far])) continue;
      next = far;
      break;
    }
    at = points[next];
    path.push(at);
  }
  return path;
}
