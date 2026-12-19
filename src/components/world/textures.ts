import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { detectGraphics } from "@/lib/graphics";
import { ROOM_DEPTH, ROOM_WIDTH, type RoomPlacement } from "@/lib/worldLayout";

/** Keeps slanted textures sharp. Free on a graphics card, but halves the frame rate without one. */
export const textureAnisotropy = () => (detectGraphics() === "gpu" ? 8 : 1);

type Draw = (context: CanvasRenderingContext2D, width: number, height: number) => void;

export function canvasTexture(width: number, height: number, draw: Draw): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

/** Stable 0..1 noise, so tiles look the same on every visit. */
function noise(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function drawTile(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, shade: number) {
  context.fillStyle = color;
  context.fillRect(x, y, size, size);
  context.fillStyle = shade > 0.5 ? `rgb(255 255 255 / ${(shade - 0.5) * 0.2})` : `rgb(0 0 0 / ${(0.5 - shade) * 0.07})`;
  context.fillRect(x, y, size, size);
  const line = Math.max(1, size / 48);
  context.fillStyle = "rgb(255 255 255 / 0.4)";
  context.fillRect(x, y, size, line);
  context.fillRect(x, y, line, size);
  context.fillStyle = "rgb(40 30 60 / 0.13)";
  context.fillRect(x, y + size - line, size, line);
  context.fillRect(x + size - line, y, line, size);
}

/** Soft contact shadow under something standing on the floor. Coordinates are tile centres. */
function drawContact(context: CanvasRenderingContext2D, size: number, x: number, z: number, w: number, d: number) {
  const far = 10_000;
  context.save();
  context.shadowColor = "rgb(35 25 60 / 0.42)";
  context.shadowBlur = size * 0.42;
  context.shadowOffsetX = far;
  context.fillStyle = "#000";
  context.fillRect((x + 0.5 - w / 2) * size - far, (z + 0.5 - d / 2) * size, w * size, d * size);
  context.restore();
}

const ROOM_TILE = 64;

/** Tiled floor with ambient occlusion painted in, so depth costs nothing per frame. */
export function createRoomFloorTexture(room: RoomPlacement): CanvasTexture {
  const { theme, origin } = room;
  return canvasTexture(ROOM_WIDTH * ROOM_TILE, ROOM_DEPTH * ROOM_TILE, (context, width, height) => {
    for (let z = 0; z < ROOM_DEPTH; z++) {
      for (let x = 0; x < ROOM_WIDTH; x++) {
        const color = (x + z) % 2 ? theme.floor : theme.floorAlt;
        drawTile(context, x * ROOM_TILE, z * ROOM_TILE, ROOM_TILE, color, noise(x + origin.x, z + origin.z));
      }
    }
    // Walls: deep on the tall back sides, faint along the low front ones.
    const reach = ROOM_TILE * 2;
    const sides: [number, number, number, number, number][] = [
      [0, 0, 0, reach, 0.36],
      [0, 0, reach, 0, 0.36],
      [0, height, 0, height - reach * 0.6, 0.18],
      [width, 0, width - reach * 0.6, 0, 0.18],
    ];
    for (const [x0, y0, x1, y1, strength] of sides) {
      const gradient = context.createLinearGradient(x0, y0, x1, y1);
      gradient.addColorStop(0.15, `rgb(40 30 70 / ${strength})`);
      gradient.addColorStop(1, "rgb(40 30 70 / 0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
    }
    for (const { rack, stand } of room.services) {
      drawContact(context, ROOM_TILE, rack.x - origin.x, rack.z - origin.z, 1.5, 1.1);
      // Ring where the engineer stands
      context.strokeStyle = "rgb(255 255 255 / 0.75)";
      context.lineWidth = ROOM_TILE * 0.08;
      context.beginPath();
      context.arc((stand.x - origin.x + 0.5) * ROOM_TILE, (stand.z - origin.z + 0.5) * ROOM_TILE, ROOM_TILE * 0.5, 0, Math.PI * 2);
      context.stroke();
    }
    for (const plant of room.plants) drawContact(context, ROOM_TILE, plant.x - origin.x, plant.z - origin.z, 0.5, 0.5);
    drawContact(context, ROOM_TILE, room.desk.x - origin.x, room.desk.z - origin.z, 0.9, 1.9);
    drawContact(context, ROOM_TILE, room.chair.x - origin.x, room.chair.z - origin.z, 0.6, 0.6);
  });
}

/** Repeating paving for the campus; repeats every 8 tiles. */
export function createPlazaTexture(width: number, depth: number): CanvasTexture {
  const tile = 64;
  const texture = canvasTexture(tile * 8, tile * 8, (context) => {
    for (let z = 0; z < 8; z++) {
      for (let x = 0; x < 8; x++) {
        drawTile(context, x * tile, z * tile, tile, (x + z) % 2 ? "#eaddc4" : "#f3e9d5", noise(x, z));
      }
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(width / 8, depth / 8);
  return texture;
}

/** Front of a server: drive bays, vents and ports. LEDs are separate because they blink. */
export function createRackFrontTexture(units: number): CanvasTexture {
  return canvasTexture(512, 840, (context, width, height) => {
    context.fillStyle = "#161d2b";
    context.fillRect(0, 0, width, height);
    const unit = height / units;
    for (let i = 0; i < units; i++) {
      const top = i * unit + 7;
      const size = unit - 14;
      const metal = context.createLinearGradient(0, top, 0, top + size);
      metal.addColorStop(0, "#a3b0ca");
      metal.addColorStop(0.12, "#7f8dab");
      metal.addColorStop(1, "#5d6a87");
      context.fillStyle = metal;
      context.beginPath();
      context.roundRect(14, top, width - 28, size, 10);
      context.fill();

      context.fillStyle = "#2a3448";
      if (i % 3 === 2) {
        // Vented unit
        for (let row = 0; row < 5; row++) {
          for (let column = 0; column < 14; column++) {
            context.beginPath();
            context.arc(48 + column * 21 + (row % 2) * 10, top + 24 + row * 19, 6, 0, Math.PI * 2);
            context.fill();
          }
        }
      } else {
        // Drive bays with a handle each
        for (let bay = 0; bay < 4; bay++) {
          const x = 36 + bay * 76;
          context.fillStyle = "#2a3448";
          context.beginPath();
          context.roundRect(x, top + 16, 66, size - 32, 6);
          context.fill();
          context.fillStyle = "#46546f";
          context.fillRect(x + 8, top + 26, 50, 10);
          context.fillStyle = "#8f9dba";
          context.fillRect(x + 8, top + size - 42, 50, 7);
        }
      }
      // Recess behind the LEDs
      context.fillStyle = "#1d2536";
      context.beginPath();
      context.roundRect(width - 148, top + 22, 112, size - 44, 10);
      context.fill();
    }
  });
}

/** Round soft shadow that follows the engineer; the shadow map itself stays static. */
export function createBlobTexture(): CanvasTexture {
  return canvasTexture(128, 128, (context) => {
    const gradient = context.createRadialGradient(64, 64, 8, 64, 64, 62);
    gradient.addColorStop(0, "rgb(30 22 55 / 0.5)");
    gradient.addColorStop(1, "rgb(30 22 55 / 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  });
}
