import { describe, expect, it } from "vitest";
import { PROJECTS } from "@/lib/server/catalog";
import { findPath } from "./pathfinding";
import { buildWorldLayout, findRoomAt, findWorldPath } from "./worldLayout";

const layout = buildWorldLayout(PROJECTS);

describe("buildWorldLayout", () => {
  it("makes every room entry and service stand reachable from the spawn", () => {
    for (const room of layout.rooms) {
      for (const tile of [room.entry, ...room.services.map((s) => s.stand)]) {
        expect(findWorldPath(layout, layout.spawn, tile), room.project.name).not.toBeNull();
        expect(findRoomAt(layout, tile)).toBe(room);
      }
    }
  });

  it("keeps the engineer out of the strip right in front of the racks", () => {
    const { rack } = layout.rooms[0].services[0];
    expect(findWorldPath(layout, layout.spawn, { x: rack.x, z: rack.z + 1 })).toBeNull();
  });

  it("rejects a project with more services than a room can hold", () => {
    const services = Array.from({ length: 5 }, (_, i) => ({ id: `s${i}`, name: `s${i}`, methods: [] }));
    expect(() => buildWorldLayout([{ id: "big", name: "Big", services }])).toThrow(/en fazla/);
  });
});

describe("findPath", () => {
  const wall = (x: number, z: number) => x === 1 && z !== 2;

  it("goes around walls without cutting corners", () => {
    const path = findPath({ x: 0, z: 0 }, { x: 2, z: 0 }, 3, 3, wall);
    expect(path?.at(-1)).toEqual({ x: 2, z: 0 });
    expect(path).toContainEqual({ x: 0, z: 2 });
    expect(path).toContainEqual({ x: 1, z: 2 });
    expect(path?.some((t) => wall(t.x, t.z))).toBe(false);
  });

  it("returns [] at the destination and null when unreachable", () => {
    expect(findPath({ x: 0, z: 0 }, { x: 0, z: 0 }, 3, 3, wall)).toEqual([]);
    expect(findPath({ x: 0, z: 0 }, { x: 2, z: 0 }, 3, 3, (x) => x === 1)).toBeNull();
  });
});
