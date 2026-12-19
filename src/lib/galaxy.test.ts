import { Ray, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { PROJECTS } from "@/lib/server/catalog";
import { GALAXY_PROJECTS } from "@/lib/server/galaxyCatalog";
import { easeFlight, flightSeconds, parkingSpot } from "./galaxyFlight";
import { buildGalaxyLayout, MAX_PLANET_RADIUS, planetPosition, planetRadius } from "./galaxyLayout";
import { pickFromGalaxy } from "./galaxyPick";
import { galaxyReducer, INITIAL_GALAXY_STATE, isInsidePlanet } from "./galaxyState";
import { CAMPUS } from "./worldState";

const layout = buildGalaxyLayout(GALAXY_PROJECTS);
const systemOf = (id: string) => layout.systems.find((s) => s.project.id === id)!;

describe("galaxy catalog", () => {
  it("keeps every room project and grows E-Ticaret to 60 services", () => {
    expect(GALAXY_PROJECTS.map((p) => p.id)).toEqual(PROJECTS.map((p) => p.id));
    expect(systemOf("e-commerce").project.services).toHaveLength(60);
  });

  it("has unique service ids", () => {
    const ids = GALAXY_PROJECTS.flatMap((p) => p.services).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("galaxy layout", () => {
  it("gives every service a planet", () => {
    for (const { project, planets } of layout.systems) {
      expect(planets.map((p) => p.service.id)).toEqual(project.services.map((s) => s.id));
    }
  });

  it("keeps planets apart and away from their sun at any time", () => {
    for (const system of layout.systems) {
      for (const time of [0, 500]) {
        const spots = system.planets.map((p) => planetPosition(system, p, time, { x: 0, y: 0, z: 0 }));
        spots.forEach((a, i) => {
          const fromSun = Math.hypot(a.x - system.center.x, a.z - system.center.z);
          expect(fromSun).toBeGreaterThan(system.sunRadius + MAX_PLANET_RADIUS);
          for (const b of spots.slice(i + 1)) {
            expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(MAX_PLANET_RADIUS * 2);
          }
        });
      }
    }
  });

  it("does not overlap systems", () => {
    layout.systems.forEach((a, i) => {
      for (const b of layout.systems.slice(i + 1)) {
        expect(Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z)).toBeGreaterThan(a.radius + b.radius);
      }
    });
  });

  it("holds far more services than today", () => {
    const services = Array.from({ length: 300 }, (_, i) => ({ id: `s${i}`, name: `s${i}`, methods: [] }));
    const [system] = buildGalaxyLayout([{ id: "huge", name: "Huge", services }]).systems;
    expect(system.planets).toHaveLength(300);
  });

  it("makes busier services bigger, within limits", () => {
    expect(planetRadius(12_000)).toBeGreaterThan(planetRadius(1_500));
    expect(planetRadius(0)).toBeGreaterThan(0);
    expect(planetRadius(1e9)).toBe(MAX_PLANET_RADIUS);
  });
});

describe("galaxy state", () => {
  const planet = { ...CAMPUS, roomId: "a", serviceId: "s1" };

  it("flies to a planet and lands", () => {
    const flying = galaxyReducer(INITIAL_GALAXY_STATE, { type: "go", to: planet });
    expect(flying).toEqual({ place: CAMPUS, target: planet });
    expect(galaxyReducer(flying, { type: "arrived", target: planet })).toEqual({ place: planet, target: null });
  });

  it("ignores the arrival of a flight that was redirected", () => {
    const first = galaxyReducer(INITIAL_GALAXY_STATE, { type: "go", to: planet });
    const second = galaxyReducer(first, { type: "go", to: { ...CAMPUS, roomId: "b" } });
    expect(galaxyReducer(second, { type: "arrived", target: planet })).toBe(second);
  });

  it("runs to the first server, then switches between methods at once", () => {
    const inside = { place: planet, target: null };
    const method = { ...planet, methodId: "m1" };
    const running = galaxyReducer(inside, { type: "go", to: method });
    expect(running).toEqual({ place: planet, target: method });
    expect(isInsidePlanet(running)).toBe(true);
    const there = galaxyReducer(running, { type: "arrived", target: method });
    expect(there).toEqual({ place: method, target: null });
    const other = { ...planet, methodId: "m2" };
    expect(galaxyReducer(there, { type: "go", to: other })).toEqual({ place: other, target: null });
    expect(galaxyReducer(there, { type: "go", to: planet })).toEqual(inside);
  });

  it("leaves the planet without flying", () => {
    const inside = { place: planet, target: null };
    const system = galaxyReducer(inside, { type: "go", to: { ...CAMPUS, roomId: "a" } });
    expect(system.target).toBeNull();
    expect([isInsidePlanet(inside), isInsidePlanet(system)]).toEqual([true, false]);
    expect(galaxyReducer(inside, { type: "go", to: CAMPUS })).toEqual({ place: CAMPUS, target: null });
  });

  it("stays in the system while flying to a neighbour planet", () => {
    const next = galaxyReducer({ place: planet, target: null }, { type: "go", to: { ...planet, serviceId: "s2" } });
    expect(next.place).toEqual({ ...CAMPUS, roomId: "a" });
  });
});

describe("picking", () => {
  const system = systemOf("e-commerce");
  const planet = system.planets[20];
  const position = planetPosition(system, planet, 30, new Vector3());
  const ray = new Ray(position.clone().add(new Vector3(0, 40, 0)), new Vector3(0, -1, 0));
  const options = { orbitTime: 30, radiusOf: () => 0.8, tolerance: 0.01 };

  it("picks the planet inside the visited system", () => {
    expect(pickFromGalaxy(layout, ray, { ...options, currentRoomId: "e-commerce" })?.planet).toBe(planet);
  });

  it("ignores planets that shrank out of the view", () => {
    const pick = pickFromGalaxy(layout, ray, { ...options, radiusOf: () => 0, currentRoomId: "e-commerce" });
    expect(pick).toBeNull();
  });

  it("picks the whole system from outside", () => {
    const pick = pickFromGalaxy(layout, ray, { ...options, currentRoomId: null });
    expect(pick).toEqual({ system, planet: null });
  });
});

describe("flight", () => {
  it("is quick, and longer for longer distances", () => {
    expect(flightSeconds(5)).toBeLessThan(1);
    expect(flightSeconds(60)).toBeGreaterThan(flightSeconds(5));
    expect(flightSeconds(10_000)).toBeLessThanOrEqual(2.1);
  });

  it("starts and ends at rest", () => {
    expect([easeFlight(0), easeFlight(0.5), easeFlight(1)]).toEqual([0, 0.5, 1]);
  });

  it("parks outside the planet", () => {
    const system = systemOf("payments");
    for (const planet of system.planets) {
      const center = planetPosition(system, planet, 12, new Vector3());
      const spot = parkingSpot(system, planet, 1, 12, new Vector3());
      expect(spot.distanceTo(center)).toBeGreaterThan(1.5);
    }
  });
});
