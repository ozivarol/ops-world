import { Vector3 } from "three";

/** Values that change every frame; shared through a ref so React never re-renders for them. */
export interface GalaxyMotion {
  /** Seconds of orbiting so far; stands still on the way to and inside a planet. */
  orbitTime: number;
  ship: Vector3;
  /** 0 parked, 1 at the fastest point of a flight. */
  thrust: number;
  /** Progress of the current flight, 0..1. */
  progress: number;
  /** Per service: 1 drawn at full size, 0 shrunk away because it blocked the view. Missing means 1. */
  presence: Map<string, number>;
}

export const createMotion = (): GalaxyMotion => ({
  orbitTime: 0,
  ship: new Vector3(),
  thrust: 0,
  progress: 1,
  presence: new Map(),
});

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
