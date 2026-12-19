/** Colours inside a planet, in the order of the planet surfaces in spaceTextures. */
export interface PlanetTheme {
  floor: string;
  wall: string;
  deep: string;
  glow: string;
}

export const PLANET_THEMES: PlanetTheme[] = [
  { floor: "#bfe1f0", wall: "#2f86c9", deep: "#123a68", glow: "#8fe9ff" },
  { floor: "#f1dfcb", wall: "#bd8571", deep: "#55343a", glow: "#ffd9b8" },
  { floor: "#d3d0e6", wall: "#7a75a0", deep: "#322f52", glow: "#cbc1ff" },
  { floor: "#e0f1f9", wall: "#7fb8d6", deep: "#285a80", glow: "#d2f6ff" },
  { floor: "#ccd6fa", wall: "#4f65c6", deep: "#1f2a6b", glow: "#a9bdff" },
  { floor: "#efd2e2", wall: "#a9648d", deep: "#4a2342", glow: "#ffbce6" },
];
