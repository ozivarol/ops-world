import { describe, expect, it } from "vitest";
import { GALAXY_PROJECTS } from "@/lib/server/galaxyCatalog";
import type { ServiceSummary } from "@/types/catalog";
import { buildPlanetInterior, findInteriorPath, groundHeight, SHIP_SPOT, SPAWN } from "./planetInterior";

const serviceWith = (count: number): ServiceSummary => ({
  id: "s",
  name: "s",
  methods: Array.from({ length: count }, (_, i) => ({ id: `m${i}`, verb: "GET", path: `/${i}` })),
});

describe("planet interior", () => {
  it("gives every method of every service its own server", () => {
    for (const service of GALAXY_PROJECTS.flatMap((p) => p.services)) {
      expect(buildPlanetInterior(service).stations.map((s) => s.method.id)).toEqual(service.methods.map((m) => m.id));
    }
  });

  it.each([1, 2, 9, 10, 20, 23, 24, 60])("keeps %i servers apart and on the far side", (count) => {
    const { stations } = buildPlanetInterior(serviceWith(count));
    expect(stations).toHaveLength(count);
    stations.forEach((a, i) => {
      expect(a.z).toBeLessThan(0);
      for (const b of stations.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2.4);
    });
  });

  it("reaches every server from the ship and from its neighbour, without running through anything", () => {
    for (const count of [1, 20, 60]) {
      const interior = buildPlanetInterior(serviceWith(count));
      let from = SPAWN;
      for (const { stand } of interior.stations) {
        for (const start of [SPAWN, from]) {
          const path = findInteriorPath(interior, start, stand);
          if (start !== stand) expect(path?.at(-1)).toEqual(stand);
          let at = start;
          for (const next of path ?? []) {
            for (let t = 0; t <= 1; t += 0.05) {
              const x = at.x + (next.x - at.x) * t;
              const z = at.z + (next.z - at.z) * t;
              for (const s of interior.stations) expect(Math.hypot(x - s.x, z - s.z)).toBeGreaterThan(0.8);
            }
            at = next;
          }
        }
        from = stand;
      }
    }
  });

  it("refuses places the developer cannot stand on", () => {
    const interior = buildPlanetInterior(serviceWith(5));
    expect(findInteriorPath(interior, SPAWN, interior.stations[0])).toBeNull();
    expect(findInteriorPath(interior, SPAWN, SHIP_SPOT)).toBeNull();
    expect(findInteriorPath(interior, SPAWN, { x: 0, z: 100 })).toBeNull();
  });

  it("has ground that only rises towards the shell", () => {
    for (let r = 0; r < 30; r += 0.5) expect(groundHeight(r + 0.5)).toBeGreaterThanOrEqual(groundHeight(r));
    expect(groundHeight(12)).toBeCloseTo(groundHeight(11.999), 2);
  });
});
