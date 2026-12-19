import { Vector3, type Ray } from "three";
import { MIN_PLANET_RADIUS, planetPosition, type GalaxyLayout, type PlanetPlacement, type SystemPlacement } from "./galaxyLayout";

export interface GalaxyPick {
  system: SystemPlacement;
  planet: PlanetPlacement | null;
}

interface PickOptions {
  /** Planets can only be picked in the system that is being visited. */
  currentRoomId: string | null;
  orbitTime: number;
  /** Size as currently drawn; planets that shrank out of the view cannot be picked. */
  radiusOf: (serviceId: string) => number;
  /** World size of the click tolerance per unit of distance, so small planets are easy to hit. */
  tolerance: number;
}

const point = new Vector3();

/** Finds what a pointer ray means: a planet of the current system, or another system as a whole. */
export function pickFromGalaxy(layout: GalaxyLayout, ray: Ray, options: PickOptions): GalaxyPick | null {
  const { currentRoomId, orbitTime, radiusOf, tolerance } = options;
  const current = layout.systems.find((s) => s.project.id === currentRoomId);
  let best: { planet: PlanetPlacement; miss: number } | null = null;
  for (const planet of current?.planets ?? []) {
    const radius = radiusOf(planet.service.id);
    if (radius < MIN_PLANET_RADIUS / 2) continue;
    planetPosition(current!, planet, orbitTime, point);
    const distance = point.distanceTo(ray.origin);
    const miss = ray.distanceToPoint(point) / Math.max(radius * 1.1, distance * tolerance);
    if (miss <= 1 && (!best || miss < best.miss)) best = { planet, miss };
  }
  if (current && best) return { system: current, planet: best.planet };

  for (const system of layout.systems) {
    if (system === current || ray.direction.y === 0) continue;
    const along = (system.center.y - ray.origin.y) / ray.direction.y;
    if (along <= 0) continue;
    ray.at(along, point);
    if (Math.hypot(point.x - system.center.x, point.z - system.center.z) <= system.radius) return { system, planet: null };
  }
  return null;
}
