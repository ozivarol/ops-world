import { Color, CylinderGeometry, IcosahedronGeometry, type BufferGeometry } from "three";
import { DOOR_OFFSETS, ROOM_DEPTH, ROOM_WIDTH, type RoomPlacement } from "@/lib/worldLayout";
import { block, merge, paint } from "./geometry";

const BACK_HEIGHT = 1.9;
const FRONT_HEIGHT = 0.45;
const THICKNESS = 0.4;
const RIGHT = ROOM_WIDTH - 1;
const FRONT = ROOM_DEPTH - 1;

/** Everything in a room that never moves, merged into a single mesh. */
export function buildRoomGeometry(room: RoomPlacement): BufferGeometry {
  const wall = new Color(room.theme.wall);
  const light = wall.clone().lerp(new Color("#ffffff"), 0.45);
  const dark = wall.clone().multiplyScalar(0.62);
  const parts: BufferGeometry[] = [];

  const addWall = (x0: number, z0: number, x1: number, z1: number, height: number) => {
    const size = [x1 - x0 + THICKNESS, z1 - z0 + THICKNESS];
    const center = [(x0 + x1) / 2, (z0 + z1) / 2];
    parts.push(block([size[0], height, size[1]], [center[0], height / 2, center[1]], wall, 0.04));
    parts.push(block([size[0] + 0.12, 0.12, size[1] + 0.12], [center[0], height + 0.04, center[1]], light, 0.05));
    parts.push(block([size[0] + 0.08, 0.16, size[1] + 0.08], [center[0], 0.08, center[1]], dark, 0.03));
  };
  addWall(0, 0, RIGHT, 0, BACK_HEIGHT);
  addWall(0, 0, 0, FRONT, BACK_HEIGHT);
  addWall(RIGHT, 0, RIGHT, FRONT, FRONT_HEIGHT);
  addWall(0, FRONT, DOOR_OFFSETS[0] - 1, FRONT, FRONT_HEIGHT);
  addWall(DOOR_OFFSETS[1] + 1, FRONT, RIGHT, FRONT, FRONT_HEIGHT);

  // Windows on the left wall
  for (const z of [2.1, 4.3, 6.5]) {
    parts.push(block([0.12, 1.06, 1.6], [0.2, 1.08, z], "#ffffff", 0.04));
    parts.push(block([0.14, 0.86, 0.66], [0.21, 1.08, z - 0.37], "#bfe8f7", 0.02));
    parts.push(block([0.14, 0.86, 0.66], [0.21, 1.08, z + 0.37], "#a9dcf1", 0.02));
  }
  // Cable trunking along the back wall
  parts.push(block([RIGHT - 0.8, 0.12, 0.12], [RIGHT / 2, 1.62, 0.28], "#eef1f6", 0.03));

  // Door posts and mat
  for (const x of [DOOR_OFFSETS[0] - 0.8, DOOR_OFFSETS[1] + 0.8]) {
    parts.push(block([0.3, 0.95, 0.55], [x, 0.475, FRONT], "#ffffff", 0.06));
    parts.push(block([0.36, 0.14, 0.61], [x, 1, FRONT], "#ffc83d", 0.05));
  }
  parts.push(block([1.8, 0.05, 0.9], [(DOOR_OFFSETS[0] + DOOR_OFFSETS[1]) / 2, 0.05, FRONT - 0.2], "#4a5874", 0.02));

  // Monitor, keyboard and mug on the desk
  const deskX = room.desk.x - room.origin.x;
  const deskZ = room.desk.z - room.origin.z;
  parts.push(block([0.26, 0.04, 0.4], [deskX + 0.16, 0.85, deskZ], "#2c3850", 0.02));
  parts.push(block([0.06, 0.3, 0.08], [deskX + 0.2, 1, deskZ], "#2c3850", 0.02));
  parts.push(block([0.08, 0.62, 1.05], [deskX + 0.14, 1.3, deskZ], "#2c3850", 0.03));
  parts.push(block([0.02, 0.52, 0.95], [deskX + 0.1, 1.3, deskZ], "#7fd0f0", 0.005));
  parts.push(block([0.2, 0.04, 0.6], [deskX - 0.2, 0.85, deskZ], "#eef1f6", 0.02));
  parts.push(paint(new CylinderGeometry(0.06, 0.05, 0.14, 12), "#ffc83d").translate(deskX - 0.15, 0.9, deskZ + 0.55));

  return merge(parts);
}

function foliage(radius: number, x: number, y: number, z: number, color: string): BufferGeometry {
  const ball = paint(new IcosahedronGeometry(radius, 1), color).translate(x, y, z);
  ball.computeVertexNormals();
  return ball;
}

export function buildTreeGeometry(): BufferGeometry {
  return merge([
    paint(new CylinderGeometry(0.1, 0.16, 0.9, 8), "#8a5a3c").translate(0, 0.45, 0),
    foliage(0.72, 0, 1.3, 0, "#4f9d4a"),
    foliage(0.52, 0.34, 1.75, 0.12, "#62b058"),
    foliage(0.42, -0.28, 1.9, -0.1, "#78c268"),
  ]);
}

export function buildBushGeometry(): BufferGeometry {
  return merge([
    foliage(0.42, 0, 0.26, 0, "#4f9d4a"),
    foliage(0.3, 0.36, 0.2, 0.1, "#62b058"),
    foliage(0.26, -0.32, 0.18, 0.14, "#78c268"),
  ]);
}
