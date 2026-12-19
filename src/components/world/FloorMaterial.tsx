import type { Texture } from "three";
import { detectGraphics } from "@/lib/graphics";

/**
 * Floors cover most of the screen. Light hits them evenly, so without a graphics card
 * (and therefore without shadows) a constant tint gives the same look for far less work.
 */
export function FloorMaterial({ map, highlighted = false }: { map: Texture; highlighted?: boolean }) {
  if (detectGraphics() === "software") {
    return <meshBasicMaterial map={map} color={highlighted ? [1.35, 1.25, 0.75] : [1.12, 1.07, 0.97]} />;
  }
  return <meshLambertMaterial map={map} emissive="#ffd257" emissiveIntensity={highlighted ? 0.28 : 0} />;
}
