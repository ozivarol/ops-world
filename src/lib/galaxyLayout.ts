import type { ProjectSummary, ServiceSummary } from "@/types/catalog";
import { seeded } from "./seeded";

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface PlanetPlacement {
  service: ServiceSummary;
  orbitRadius: number;
  /** Angle on the orbit at time zero. */
  angle: number;
  /** Radians per second; the same for every planet of an orbit, so they never catch up. */
  speed: number;
  /** Which surface texture to use. */
  kind: number;
  hasRing: boolean;
}

export interface SystemPlacement {
  project: ProjectSummary;
  center: Point3;
  sunRadius: number;
  orbits: number[];
  /** Everything of the system fits in this circle. */
  radius: number;
  planets: PlanetPlacement[];
}

export interface GalaxyLayout {
  systems: SystemPlacement[];
  /** Half size of the area covered by all systems. */
  extent: { x: number; z: number };
}

export const PLANET_KINDS = 6;
export const MIN_PLANET_RADIUS = 0.42;
export const MAX_PLANET_RADIUS = 1.15;
/** Room between neighbouring orbits, and between neighbours on one orbit. */
const PLANET_SPACING = 2.6;
const SYSTEM_GAP = 2.5;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Screens are wider than tall; so is the galaxy. */
const STRETCH = 1.3;

/** Busier services are bigger planets. Logarithmic, so a quiet service stays visible. */
export function planetRadius(requestsPerMinute: number | undefined): number {
  if (requestsPerMinute === undefined) return 0.7;
  const share = (Math.log10(Math.max(1, requestsPerMinute)) - 2.8) / 1.3;
  return MIN_PLANET_RADIUS + (MAX_PLANET_RADIUS - MIN_PLANET_RADIUS) * Math.min(1, Math.max(0, share));
}

const capacityOf = (orbitRadius: number) => Math.floor((2 * Math.PI * orbitRadius) / PLANET_SPACING);

/** Chooses as many orbits as needed and fills them evenly, also the outer ones. */
function fillOrbits(count: number, firstOrbit: number): { radius: number; count: number }[] {
  const orbits: { radius: number; count: number }[] = [];
  let capacity = 0;
  while (orbits.length < Math.min(count, 3) || capacity < count) {
    const radius = firstOrbit + orbits.length * PLANET_SPACING;
    orbits.push({ radius, count: 0 });
    capacity += capacityOf(radius);
  }
  const fill = (orbit: { radius: number; count: number }) => (orbit.count + 1) / capacityOf(orbit.radius);
  for (let i = 0; i < count; i++) orbits.reduce((a, b) => (fill(b) < fill(a) ? b : a)).count += 1;
  return orbits;
}

function buildSystem(project: ProjectSummary): SystemPlacement {
  const sunRadius = 1.5 + Math.min(1.5, project.services.length / 40);
  const orbits = fillOrbits(project.services.length, sunRadius + 2.4);
  const planets: PlanetPlacement[] = [];
  orbits.forEach((orbit, index) => {
    const start = seeded(`${project.id}:${index}`) * Math.PI * 2;
    for (let i = 0; i < orbit.count; i++) {
      const service = project.services[planets.length];
      planets.push({
        service,
        orbitRadius: orbit.radius,
        angle: start + (i / orbit.count) * Math.PI * 2,
        speed: 0.22 / orbit.radius,
        kind: Math.floor(seeded(`${service.id}:kind`) * PLANET_KINDS),
        hasRing: seeded(`${service.id}:ring`) > 0.82,
      });
    }
  });
  const outermost = orbits.at(-1)?.radius ?? sunRadius;
  return {
    project,
    center: { x: 0, y: 0, z: 0 },
    sunRadius,
    orbits: orbits.map((orbit) => orbit.radius),
    radius: outermost + MAX_PLANET_RADIUS + 0.3,
    planets,
  };
}

/** Biggest project in the middle; each next one takes the first free spot on a spiral. */
export function buildGalaxyLayout(projects: ProjectSummary[]): GalaxyLayout {
  const systems = projects.map(buildSystem);
  const placed: SystemPlacement[] = [];
  for (const system of systems.toSorted((a, b) => b.planets.length - a.planets.length)) {
    const isFree = (x: number, z: number) =>
      placed.every((p) => Math.hypot(p.center.x - x, p.center.z - z) >= p.radius + system.radius + SYSTEM_GAP);
    for (let t = 0; ; t++) {
      const distance = 2.5 * Math.sqrt(t);
      const x = Math.cos(t * GOLDEN_ANGLE) * distance * STRETCH;
      const z = Math.sin(t * GOLDEN_ANGLE) * distance;
      if (!isFree(x, z)) continue;
      system.center = { x, y: placed.length === 0 ? 0 : (seeded(`${system.project.id}:height`) - 0.5) * 7, z };
      break;
    }
    placed.push(system);
  }
  return {
    systems,
    extent: {
      x: Math.max(0, ...systems.map((s) => Math.abs(s.center.x) + s.radius)),
      z: Math.max(0, ...systems.map((s) => Math.abs(s.center.z) + s.radius)),
    },
  };
}

/** Writes the position at the given orbit time into `out`, so it can run every frame without garbage. */
export function planetPosition<T extends Point3>(system: SystemPlacement, planet: PlanetPlacement, time: number, out: T): T {
  const angle = planet.angle + planet.speed * time;
  out.x = system.center.x + Math.cos(angle) * planet.orbitRadius;
  out.y = system.center.y;
  out.z = system.center.z + Math.sin(angle) * planet.orbitRadius;
  return out;
}
