import { planetPosition, type PlanetPlacement, type Point3, type SystemPlacement } from "./galaxyLayout";

/** Short hops feel instant, crossing the whole galaxy still takes barely two seconds. */
export function flightSeconds(distance: number): number {
  return Math.min(2.1, 0.75 + distance * 0.012);
}

/** Slow start, fast middle, soft landing. */
export function easeFlight(t: number): number {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Direction from which a planet is viewed: half from its sunny side, so the sun itself stays out of the way. */
export function planetViewAngle(system: SystemPlacement, planetAt: Point3): number {
  const toSun = Math.atan2(system.center.x - planetAt.x, system.center.z - planetAt.z);
  return toSun + 1.2;
}

/** Parking spot: next to a planet (left of it as seen by the camera), or above the sun of a system. */
export function parkingSpot<T extends Point3>(
  system: SystemPlacement,
  planet: PlanetPlacement | undefined,
  radius: number,
  orbitTime: number,
  out: T,
): T {
  if (!planet) {
    out.x = system.center.x + system.sunRadius * 0.9;
    out.y = system.center.y + system.sunRadius + 1.6;
    out.z = system.center.z + system.sunRadius + 1.2;
    return out;
  }
  planetPosition(system, planet, orbitTime, out);
  const view = planetViewAngle(system, out);
  const side = radius + 0.75;
  out.x -= Math.cos(view) * side;
  out.z += Math.sin(view) * side;
  out.y += radius * 0.75 + 0.2;
  return out;
}
