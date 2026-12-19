import { useMemo } from "react";
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { GalaxyLayout } from "@/lib/galaxyLayout";
import { seeded } from "@/lib/seeded";
import { createGlowTexture } from "./spaceTextures";

const STAR_DISTANCE = 620;
const STAR_COLORS = ["#ffffff", "#cfe0ff", "#ffe6c4", "#b9d2ff"].map((color) => new Color(color));
const DUST_COLORS = ["#ffd9a8", "#8fd3e8", "#f2a7a0"].map((color) => new Color(color));

function pointCloud(count: number, place: (i: number) => [number, number, number], colors: Color[], key: string) {
  const positions: number[] = [];
  const tints: number[] = [];
  for (let i = 0; i < count; i++) {
    positions.push(...place(i));
    const strength = 0.35 + seeded(`${key}:b${i}`) * 0.65;
    tints.push(...colors[i % colors.length].clone().multiplyScalar(strength).toArray());
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setAttribute("color", new Float32BufferAttribute(tints, 3));
}

interface DeepSpaceProps {
  layout: GalaxyLayout;
  lowPower: boolean;
  /** From inside a planet only the stars are visible. */
  starsOnly: boolean;
}

/** Backdrop: stars all around, and a two-armed spiral of dust the systems float in. */
export function DeepSpace({ layout, lowPower, starsOnly }: DeepSpaceProps) {
  const soft = useMemo(() => createGlowTexture(0.12), []);
  const stars = useMemo(
    () =>
      pointCloud(
        lowPower ? 700 : 2600,
        (i) => {
          const y = seeded(`star:y${i}`) * 2 - 1;
          const angle = seeded(`star:a${i}`) * Math.PI * 2;
          const flat = Math.sqrt(1 - y * y);
          return [Math.cos(angle) * flat * STAR_DISTANCE, y * STAR_DISTANCE, Math.sin(angle) * flat * STAR_DISTANCE];
        },
        STAR_COLORS,
        "star",
      ),
    [lowPower],
  );
  const { x: width, z: depth } = layout.extent;
  const dust = useMemo(
    () =>
      pointCloud(
        lowPower ? 900 : 5200,
        (i) => {
          const along = seeded(`dust:l${i}`) ** 0.7;
          const spread = (seeded(`dust:s${i}`) + seeded(`dust:t${i}`) - 1) * (0.5 + along * 0.4);
          const angle = (i % 2) * Math.PI + along * 5.2 + spread;
          const y = (seeded(`dust:y${i}`) - 0.5) * 10 * (1.2 - along);
          return [Math.cos(angle) * along * width * 1.25, y - 3, Math.sin(angle) * along * depth * 1.25];
        },
        DUST_COLORS,
        "dust",
      ),
    [width, depth, lowPower],
  );
  const clouds: { position: [number, number, number]; size: number; color: string }[] = [
    { position: [0, -10, 0], size: 2.1, color: "#5c4a3c" },
    { position: [width * 0.5, -16, -depth * 0.35], size: 1.7, color: "#123f5c" },
    { position: [-width * 0.55, -16, depth * 0.3], size: 1.7, color: "#153a5e" },
    { position: [-width * 0.3, -14, -depth * 0.5], size: 1.3, color: "#4a2740" },
  ];

  return (
    <>
      <color attach="background" args={["#0a1226"]} />
      <points geometry={stars} frustumCulled={false} raycast={() => null}>
        {lowPower ? (
          <pointsMaterial vertexColors size={1.2} sizeAttenuation={false} depthWrite={false} />
        ) : (
          <pointsMaterial vertexColors size={7} map={soft} transparent sizeAttenuation={false} depthWrite={false} />
        )}
      </points>
      <points geometry={dust} visible={!starsOnly} frustumCulled={false} raycast={() => null}>
        <pointsMaterial
          vertexColors
          size={0.6}
          map={soft}
          transparent
          opacity={0.75}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </points>
      {/* Large soft layers are the most expensive pixels of the scene. */}
      {!lowPower &&
        clouds.map(({ position, size, color }, i) => (
          <mesh
            key={i}
            visible={!starsOnly}
            position={position}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={-1}
            raycast={() => null}
          >
            <planeGeometry args={[width * size, depth * size]} />
            <meshBasicMaterial map={soft} color={color} transparent blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
    </>
  );
}
