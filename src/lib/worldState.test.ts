import { describe, expect, it } from "vitest";
import { PROJECTS } from "@/lib/server/catalog";
import { buildWorldLayout } from "./worldLayout";
import { CAMPUS, INITIAL_STATE, planWalkToPlace, planWalkToTile, worldReducer, type Place } from "./worldState";

const layout = buildWorldLayout(PROJECTS);
const room = layout.rooms[1];
const inRoom: Place = { ...CAMPUS, roomId: room.project.id };
const atService: Place = { ...inRoom, serviceId: room.services[0].service.id };

describe("worldReducer", () => {
  it("enters a room only after the engineer arrives", () => {
    const walk = planWalkToPlace(layout, layout.spawn, inRoom)!;
    const walking = worldReducer(INITIAL_STATE, walk);
    expect(walking.place).toEqual(CAMPUS);
    expect(worldReducer(walking, { type: "arrived", path: walking.path }).place).toEqual(inRoom);
  });

  it("stays in the room while walking to one of its services", () => {
    const walk = planWalkToPlace(layout, room.entry, atService)!;
    expect(worldReducer({ place: inRoom, target: null, path: [] }, walk).place).toEqual(inRoom);
  });

  it("presses a button at once when already at the service", () => {
    const pressed = { ...atService, methodId: room.services[0].service.methods[0].id };
    const walk = planWalkToPlace(layout, room.services[0].stand, pressed)!;
    expect(worldReducer({ place: atService, target: null, path: [] }, walk)).toEqual({
      place: pressed,
      target: null,
      path: [],
    });
  });

  it("ignores the arrival of a path that was replaced", () => {
    const first = worldReducer(INITIAL_STATE, planWalkToPlace(layout, layout.spawn, inRoom)!);
    const second = worldReducer(first, planWalkToTile(layout, layout.spawn, { x: 0, z: 0 })!);
    expect(worldReducer(second, { type: "arrived", path: first.path })).toBe(second);
  });
});
