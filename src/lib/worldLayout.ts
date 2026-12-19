import type { ProjectSummary, ServiceSummary } from "@/types/catalog";
import { findPath, type Tile } from "./pathfinding";

export const ROOM_WIDTH = 14;
export const ROOM_DEPTH = 9;
export const DOOR_OFFSETS = [6, 7];
const COLUMN_GAP = 3;
const CORRIDOR_DEPTH = 4;
const MARGIN = 1;
const SERVICE_SPACING = 3;
const RACK_ROW = 1;
/** Nobody walks closer to the racks than this; behind them the engineer would be hidden. */
const STAND_ROW = 3;
/** Racks that fit along the back wall of one room. */
export const MAX_SERVICES_PER_ROOM = 4;

export interface RoomTheme {
  floor: string;
  floorAlt: string;
  wall: string;
}

const THEMES: RoomTheme[] = [
  { floor: "#8fd3cf", floorAlt: "#a5dedb", wall: "#2f8f8f" },
  { floor: "#f6b7a1", floorAlt: "#f9c8b6", wall: "#d8684a" },
  { floor: "#f5d488", floorAlt: "#f8dfa4", wall: "#cf9423" },
  { floor: "#bdb4ea", floorAlt: "#cbc4f0", wall: "#6c5cc0" },
  { floor: "#a9cdf0", floorAlt: "#bddaf5", wall: "#3a78b8" },
  { floor: "#f3b3cb", floorAlt: "#f7c6d8", wall: "#c4527f" },
  { floor: "#b9dca0", floorAlt: "#cae6b5", wall: "#5d9440" },
  { floor: "#d9c3a8", floorAlt: "#e4d3bd", wall: "#946a41" },
];

export interface ServicePlacement {
  service: ServiceSummary;
  rack: Tile;
  /** Where the engineer stands in front of the rack. */
  stand: Tile;
}

export interface RoomPlacement {
  project: ProjectSummary;
  origin: Tile;
  entry: Tile;
  theme: RoomTheme;
  services: ServicePlacement[];
  /** Blocked corner tiles that hold a plant. */
  plants: Tile[];
  /** Centres of the desk and chair along the right wall; each covers two tiles in depth. */
  desk: Tile;
  chair: Tile;
}

export interface WorldLayout {
  width: number;
  depth: number;
  spawn: Tile;
  rooms: RoomPlacement[];
  blocked: Set<string>;
}

const key = (x: number, z: number) => `${x},${z}`;

export function buildWorldLayout(projects: ProjectSummary[]): WorldLayout {
  const columns = Math.max(1, Math.ceil(Math.sqrt(projects.length)));
  const rows = Math.max(1, Math.ceil(projects.length / columns));
  const width = MARGIN * 2 + columns * ROOM_WIDTH + (columns - 1) * COLUMN_GAP;
  const depth = MARGIN + rows * (ROOM_DEPTH + CORRIDOR_DEPTH);
  const blocked = new Set<string>();

  const rooms = projects.map((project, index): RoomPlacement => {
    if (project.services.length > MAX_SERVICES_PER_ROOM) {
      throw new Error(`"${project.name}" odasına en fazla ${MAX_SERVICES_PER_ROOM} servis sığar.`);
    }
    const origin = {
      x: MARGIN + (index % columns) * (ROOM_WIDTH + COLUMN_GAP),
      z: MARGIN + Math.floor(index / columns) * (ROOM_DEPTH + CORRIDOR_DEPTH),
    };
    const at = (x: number, z: number): Tile => ({ x: origin.x + x, z: origin.z + z });

    for (let x = 0; x < ROOM_WIDTH; x++) {
      for (let z = 0; z < STAND_ROW; z++) blocked.add(key(origin.x + x, origin.z + z));
      if (!DOOR_OFFSETS.includes(x)) blocked.add(key(origin.x + x, origin.z + ROOM_DEPTH - 1));
    }
    for (let z = 0; z < ROOM_DEPTH; z++) {
      blocked.add(key(origin.x, origin.z + z));
      blocked.add(key(origin.x + ROOM_WIDTH - 1, origin.z + z));
    }

    const firstRack = Math.round((ROOM_WIDTH - 1 - (project.services.length - 1) * SERVICE_SPACING) / 2);
    const services = project.services.map((service, i): ServicePlacement => {
      const x = firstRack + i * SERVICE_SPACING;
      return {
        service,
        rack: at(x, RACK_ROW),
        stand: at(x, STAND_ROW),
      };
    });
    const plants = [at(1, ROOM_DEPTH - 2), at(ROOM_WIDTH - 2, ROOM_DEPTH - 2)];
    const furniture = [5, 6].flatMap((z) => [at(ROOM_WIDTH - 2, z), at(ROOM_WIDTH - 3, z)]);
    for (const tile of [...services.map((s) => s.rack), ...plants, ...furniture]) {
      blocked.add(key(tile.x, tile.z));
    }

    return {
      project,
      origin,
      entry: at(DOOR_OFFSETS[0], ROOM_DEPTH - 3),
      // Shifted per row, so neighbours in a column differ too.
      theme: THEMES[(index + Math.floor(index / columns) * 2) % THEMES.length],
      services,
      plants,
      desk: at(ROOM_WIDTH - 2, 5.5),
      chair: at(ROOM_WIDTH - 3, 5.5),
    };
  });

  return {
    width,
    depth,
    // In the corridor closest to the middle of the campus
    spawn: {
      x: Math.floor(width / 2),
      z: MARGIN + Math.max(1, Math.floor(rows / 2)) * (ROOM_DEPTH + CORRIDOR_DEPTH) - CORRIDOR_DEPTH + 1,
    },
    rooms,
    blocked,
  };
}

export function findRoomAt(layout: WorldLayout, tile: Tile): RoomPlacement | null {
  return (
    layout.rooms.find(
      ({ origin }) =>
        tile.x >= origin.x &&
        tile.x < origin.x + ROOM_WIDTH &&
        tile.z >= origin.z &&
        tile.z < origin.z + ROOM_DEPTH,
    ) ?? null
  );
}

export function findWorldPath(layout: WorldLayout, from: Tile, to: Tile): Tile[] | null {
  return findPath(from, to, layout.width, layout.depth, (x, z) => layout.blocked.has(key(x, z)));
}
