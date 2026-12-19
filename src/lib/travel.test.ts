import { describe, expect, it } from "vitest";
import { PROJECTS } from "@/lib/server/catalog";
import { travelSpeed } from "./travel";
import { buildWorldLayout, findWorldPath } from "./worldLayout";

describe("travelSpeed", () => {
  it("crosses the whole campus in a few seconds", () => {
    const layout = buildWorldLayout(PROJECTS);
    const path = findWorldPath(layout, layout.rooms[0].entry, layout.rooms.at(-1)!.services[0].stand)!;
    expect(path.length).toBeGreaterThan(50);
    expect(path.length / travelSpeed(path.length)).toBeLessThan(4);
  });
});
