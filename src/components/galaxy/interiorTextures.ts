import { RepeatWrapping, type CanvasTexture } from "three";
import { seeded } from "@/lib/seeded";
import { canvasTexture } from "../world/textures";
import type { PlanetTheme } from "./planetThemes";

/** The shell texture is repeated this many times around the planet. */
const SHELL_SECTORS = 6;

interface ShellPaint {
  theme: PlanetTheme;
  /** Distance of every row of servers, and of the edge of the floor, from the middle. */
  rows: number[];
  floorRadius: number;
  lowPower: boolean;
}

/** Floor in the lower half, wall in the upper half. Light and contact shadows are painted in. */
export function createShellTexture({ theme, rows, floorRadius, lowPower }: ShellPaint): CanvasTexture {
  const width = lowPower ? 512 : 1024;
  const height = width * 2;
  const texture = canvasTexture(width, height, (c) => {
    const unit = height / 2 / floorRadius;
    const floorY = (radius: number) => height - radius * unit;
    const line = (y: number, thickness: number, color: string) => {
      c.fillStyle = color;
      c.fillRect(0, y - thickness / 2, width, thickness);
    };

    const ground = c.createLinearGradient(0, height, 0, height / 2);
    ground.addColorStop(0, theme.floor);
    ground.addColorStop(0.75, theme.floor);
    ground.addColorStop(1, theme.wall);
    c.fillStyle = ground;
    c.fillRect(0, height / 2, width, height / 2);

    for (let i = 0; i < 90; i++) {
      const radius = 5 + seeded(`pebble:r${i}`) * (floorRadius - 5);
      const size = (0.06 + seeded(`pebble:s${i}`) * 0.2) * unit;
      c.fillStyle = i % 2 ? "rgb(255 255 255 / 0.28)" : "rgb(30 30 70 / 0.07)";
      c.beginPath();
      c.ellipse(seeded(`pebble:x${i}`) * width, floorY(radius), size * 1.2, size, 0, 0, Math.PI * 2);
      c.fill();
    }

    for (const row of rows) {
      // Soft shadow below the servers
      const shadow = c.createLinearGradient(0, floorY(row + 1.5), 0, floorY(row - 1.2));
      shadow.addColorStop(0, "rgb(30 25 65 / 0)");
      shadow.addColorStop(0.5, "rgb(30 25 65 / 0.17)");
      shadow.addColorStop(1, "rgb(30 25 65 / 0)");
      c.fillStyle = shadow;
      c.fillRect(0, floorY(row + 1.5), width, 2.7 * unit);
      // Lit walkway in front of them
      line(floorY(row - 1.7), 1 * unit, "rgb(255 255 255 / 0.35)");
      line(floorY(row - 1.2), 0.07 * unit, theme.wall);
      line(floorY(row - 2.2), 0.07 * unit, theme.wall);
    }

    const rock = c.createLinearGradient(0, height / 2, 0, 0);
    rock.addColorStop(0, theme.wall);
    rock.addColorStop(0.55, theme.deep);
    rock.addColorStop(1, theme.deep);
    c.fillStyle = rock;
    c.fillRect(0, 0, width, height / 2);

    // Layers of rock and glowing veins; whole waves, so the sectors join without a seam.
    const wave = (key: string, y: number, strength: number) => {
      const phase = seeded(`${key}:p`) * Math.PI * 2;
      const other = seeded(`${key}:q`) * Math.PI * 2;
      c.beginPath();
      for (let x = -width / 64; x <= width + width / 64; x += width / 64) {
        const turn = (x / width) * Math.PI * 2;
        c.lineTo(x, y + (Math.sin(turn + phase) * 0.6 + Math.sin(turn * 3 + other) * 0.4) * strength);
      }
    };
    for (let i = 0; i < 9; i++) {
      wave(`layer:${i}`, (height / 2) * (0.96 - i * 0.1), height * 0.012);
      c.lineWidth = height * (0.008 + seeded(`layer:w${i}`) * 0.022);
      c.strokeStyle = i % 2 ? "rgb(255 255 255 / 0.09)" : "rgb(15 10 45 / 0.16)";
      c.stroke();
    }
    c.shadowColor = theme.glow;
    c.shadowBlur = width * 0.03;
    c.strokeStyle = theme.glow;
    for (let i = 0; i < 3; i++) {
      wave(`vein:${i}`, (height / 2) * (0.84 - i * 0.17), height * 0.02);
      c.lineWidth = height * 0.0022;
      c.stroke();
    }
  });
  texture.wrapS = RepeatWrapping;
  texture.repeat.x = SHELL_SECTORS;
  return texture;
}

/** Round landing pad: used below the hologram and below the ship. */
export function createPadTexture(theme: PlanetTheme): CanvasTexture {
  return canvasTexture(512, 512, (c) => {
    c.translate(256, 256);
    const disc = (radius: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.fill();
    };
    disc(256, theme.wall);
    disc(244, "#ffffff");
    disc(236, theme.floor);
    c.strokeStyle = theme.wall;
    c.lineWidth = 4;
    for (const radius of [120, 190]) {
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = theme.wall;
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12);
      c.fillRect(-3, -226, 6, i % 2 ? 14 : 26);
    }
  });
}
