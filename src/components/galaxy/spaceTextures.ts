import { ClampToEdgeWrapping, RepeatWrapping, type CanvasTexture } from "three";
import { PLANET_KINDS } from "@/lib/galaxyLayout";
import { seeded } from "@/lib/seeded";
import { canvasTexture } from "../world/textures";

type Context = CanvasRenderingContext2D;

const WIDTH = 1024;
const HEIGHT = 256;

/** Calls `draw` again across the left and right edge, so the surface has no seam. */
function wrapped(x: number, reach: number, draw: (x: number) => void) {
  draw(x);
  if (x - reach < 0) draw(x + WIDTH);
  if (x + reach > WIDTH) draw(x - WIDTH);
}

/** Irregular island made of overlapping circles. */
function blob(context: Context, key: string, x: number, y: number, size: number) {
  for (let i = 0; i < 9; i++) {
    const angle = seeded(`${key}:a${i}`) * Math.PI * 2;
    const distance = seeded(`${key}:d${i}`) * size;
    const radius = size * (0.3 + seeded(`${key}:r${i}`) * 0.5);
    wrapped(x + Math.cos(angle) * distance * 1.6, radius * 2, (cx) => {
      context.beginPath();
      context.ellipse(cx, y + Math.sin(angle) * distance, radius * 1.5, radius, 0, 0, Math.PI * 2);
      context.fill();
    });
  }
}

function scatter(context: Context, key: string, count: number, size: number, color: string) {
  context.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const spot = `${key}:${i}`;
    const scale = 0.5 + seeded(`${spot}:s`);
    blob(context, spot, seeded(`${spot}:x`) * WIDTH, (0.12 + seeded(`${spot}:y`) * 0.76) * HEIGHT, size * scale);
  }
}

function bands(context: Context, key: string, colors: string[]) {
  let y = 0;
  for (let i = 0; y < HEIGHT; i++) {
    const height = 10 + seeded(`${key}:${i}`) * 34;
    const phase = seeded(`${key}:p${i}`) * Math.PI * 2;
    context.fillStyle = colors[Math.floor(seeded(`${key}:c${i}`) * colors.length)];
    context.beginPath();
    context.moveTo(0, HEIGHT);
    for (let x = 0; x <= WIDTH; x += 16) {
      context.lineTo(x, y + Math.sin((x / WIDTH) * Math.PI * 2 * (2 + (i % 4)) + phase) * 5);
    }
    context.lineTo(WIDTH, HEIGHT);
    context.fill();
    y += height;
  }
}

function craters(context: Context, key: string, count: number) {
  for (let i = 0; i < count; i++) {
    const spot = `${key}:${i}`;
    const radius = 5 + seeded(`${spot}:r`) ** 2 * 24;
    const y = (0.1 + seeded(`${spot}:y`) * 0.8) * HEIGHT;
    wrapped(seeded(`${spot}:x`) * WIDTH, radius * 2, (x) => {
      context.fillStyle = "rgb(255 255 255 / 0.22)";
      context.beginPath();
      context.arc(x + radius * 0.14, y + radius * 0.14, radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgb(40 36 70 / 0.34)";
      context.beginPath();
      context.arc(x, y, radius * 0.88, 0, Math.PI * 2);
      context.fill();
    });
  }
}

function poles(context: Context, color: string) {
  context.fillStyle = color;
  for (const y of [0, HEIGHT]) {
    for (let x = 0; x <= WIDTH; x += 32) {
      context.beginPath();
      context.ellipse(x, y, 30, 14 + seeded(`pole:${y}:${x % WIDTH}`) * 20, 0, 0, Math.PI * 2);
      context.fill();
    }
  }
}

/** No red, yellow or bright green planets: those colours mean trouble or health here. */
const SURFACES: ((context: Context) => void)[] = [
  (c) => {
    c.fillStyle = "#2f86c9";
    c.fillRect(0, 0, WIDTH, HEIGHT);
    scatter(c, "shelf", 9, 34, "#4ba3dd");
    scatter(c, "land", 9, 25, "#e6d3a3");
    poles(c, "#f2f8ff");
  },
  (c) => bands(c, "gas", ["#f0d9c0", "#d9a98a", "#f7ead9", "#c98f78", "#e7c3a5"]),
  (c) => {
    c.fillStyle = "#8f8bb0";
    c.fillRect(0, 0, WIDTH, HEIGHT);
    scatter(c, "maria", 8, 28, "#7b769f");
    craters(c, "moon", 70);
  },
  (c) => {
    c.fillStyle = "#cfe9f5";
    c.fillRect(0, 0, WIDTH, HEIGHT);
    scatter(c, "ice", 12, 24, "#a5d0e8");
    scatter(c, "snow", 12, 20, "#f5fcff");
  },
  (c) => bands(c, "storm", ["#4a5fc1", "#6f86dd", "#3c4da6", "#8fa5ee", "#5870cf"]),
  (c) => {
    c.fillStyle = "#b06a94";
    c.fillRect(0, 0, WIDTH, HEIGHT);
    scatter(c, "dune", 12, 26, "#c985a9");
    scatter(c, "rift", 8, 16, "#8e4f79");
    craters(c, "dune-craters", 18);
  },
];

let sharedAtlas: CanvasTexture | null = null;

/** All planet surfaces stacked in one texture, so every planet is drawn in a single call. Painted once. */
export const planetAtlas = () => (sharedAtlas ??= createPlanetAtlas());

function createPlanetAtlas(): CanvasTexture {
  const texture = canvasTexture(WIDTH, HEIGHT * PLANET_KINDS, (context) => {
    SURFACES.forEach((draw, kind) => {
      context.save();
      context.beginPath();
      context.rect(0, kind * HEIGHT, WIDTH, HEIGHT);
      context.clip();
      context.translate(0, kind * HEIGHT);
      draw(context);
      context.restore();
    });
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  return texture;
}

/** White light that fades out; tinted by the material that uses it. */
export function createGlowTexture(core: number): CanvasTexture {
  return canvasTexture(256, 256, (context) => {
    const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, "rgb(255 255 255 / 1)");
    gradient.addColorStop(core, "rgb(255 255 255 / 0.55)");
    gradient.addColorStop(core + (1 - core) * 0.4, "rgb(255 255 255 / 0.14)");
    gradient.addColorStop(1, "rgb(255 255 255 / 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);
  });
}

export function createSunTexture(): CanvasTexture {
  return canvasTexture(WIDTH, HEIGHT, (context) => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    scatter(context, "sun-dark", 22, 12, "rgb(255 190 110 / 0.16)");
  });
}
