import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { DoubleSide, SphereGeometry, type Mesh } from "three";
import { PLANET_KINDS } from "@/lib/galaxyLayout";
import { STATUS_UI } from "@/lib/health";
import { HOLOGRAM_SPOT } from "@/lib/planetInterior";
import type { ServiceHealth } from "@/types/metrics";
import { HealthBubble } from "../world/HealthBubble";
import { prefersReducedMotion } from "./motion";
import type { PlanetTheme } from "./planetThemes";
import { planetAtlas } from "./spaceTextures";

const GLOBE_HEIGHT = 1.75;

interface HologramProps {
  name: string;
  kind: number;
  theme: PlanetTheme;
  health: ServiceHealth | undefined;
  /** Height of the bubble; null hides it. */
  bubbleAt: number | null;
}

export const HOLOGRAM_HEIGHT = GLOBE_HEIGHT + 0.9;

/** The planet itself as a small globe, with the health of the whole service above it. */
export function Hologram({ name, kind, theme, health, bubbleAt }: HologramProps) {
  const globe = useRef<Mesh>(null);
  const atlas = useMemo(() => planetAtlas(), []);
  const sphere = useMemo(() => {
    const geometry = new SphereGeometry(0.8, 32, 20);
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      // The canvas is drawn top-down, so the first surface is at the top of the texture.
      uv.setY(i, 1 - (kind + 1 - (0.015 + uv.getY(i) * 0.97)) / PLANET_KINDS);
    }
    return geometry;
  }, [kind]);
  const color = health ? STATUS_UI[health.status].color : theme.glow;

  useFrame((_, delta) => {
    if (globe.current && !prefersReducedMotion()) globe.current.rotation.y += Math.min(delta, 0.1) * 0.5;
  });

  return (
    <group position={[HOLOGRAM_SPOT.x, 0, HOLOGRAM_SPOT.z]}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.85, 1.1, 0.4, 32]} />
        <meshLambertMaterial color="#3a4763" />
      </mesh>
      <mesh position={[0, 0.41, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.72, 0.07, 8, 40]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.95, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.95, 0.6, 1.1, 32, 1, true]} />
        <meshBasicMaterial
          color={theme.glow}
          transparent
          opacity={0.2}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={globe} geometry={sphere} position={[0, GLOBE_HEIGHT, 0]}>
        <meshBasicMaterial map={atlas} />
      </mesh>
      {bubbleAt !== null && <HealthBubble name={name} health={health} y={bubbleAt} />}
    </group>
  );
}
