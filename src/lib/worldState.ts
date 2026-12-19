import type { Tile } from "./pathfinding";
import { findRoomAt, findWorldPath, type WorldLayout } from "./worldLayout";

/** Where the engineer is: campus -> room -> service -> pressed method button. */
export interface Place {
  roomId: string | null;
  serviceId: string | null;
  methodId: string | null;
}

export const CAMPUS: Place = { roomId: null, serviceId: null, methodId: null };

export interface WorldState {
  place: Place;
  /** Where the current walk ends; null while standing. */
  target: Place | null;
  path: Tile[];
}

export const INITIAL_STATE: WorldState = { place: CAMPUS, target: null, path: [] };

export type WorldAction =
  | { type: "walk"; path: Tile[]; target: Place }
  | { type: "arrived"; path: Tile[] };

export function worldReducer(state: WorldState, action: WorldAction): WorldState {
  switch (action.type) {
    case "walk": {
      if (action.path.length === 0) return { place: action.target, target: null, path: [] };
      const staysInRoom = action.target.roomId !== null && action.target.roomId === state.place.roomId;
      return {
        place: staysInRoom ? { ...CAMPUS, roomId: state.place.roomId } : CAMPUS,
        target: action.target,
        path: action.path,
      };
    }
    case "arrived":
      // A click can replace the path in the same frame the old one finishes.
      if (!state.target || state.path !== action.path) return state;
      return { place: state.target, target: null, path: [] };
  }
}

export function planWalkToPlace(layout: WorldLayout, from: Tile, target: Place): WorldAction | null {
  const room = layout.rooms.find((r) => r.project.id === target.roomId);
  const service = room?.services.find((s) => s.service.id === target.serviceId);
  const path = findWorldPath(layout, from, service?.stand ?? room?.entry ?? layout.spawn);
  return path && { type: "walk", path, target };
}

export function planWalkToTile(layout: WorldLayout, from: Tile, tile: Tile): WorldAction | null {
  const path = findWorldPath(layout, from, tile);
  const roomId = findRoomAt(layout, tile)?.project.id ?? null;
  return path && { type: "walk", path, target: { ...CAMPUS, roomId } };
}
