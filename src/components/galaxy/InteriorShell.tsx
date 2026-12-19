import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  ConeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  MathUtils,
  Vector2,
  type Group,
} from "three";
import type { Tile } from "@/lib/pathfinding";
import { groundHeight, type PlanetInterior } from "@/lib/planetInterior";
import { seeded } from "@/lib/seeded";
import { merge, paint } from "../world/geometry";
import { isDrag } from "../world/iso";
import { createShellTexture } from "./interiorTextures";
import { prefersReducedMotion } from "./motion";
import type { PlanetTheme } from "./planetThemes";
import { createGlowTexture } from "./spaceTextures";

const STEPS = 24;
const WALL_FROM = MathUtils.degToRad(-35);
const WALL_TO = MathUtils.degToRad(62);

/** The wall is part of a sphere that starts at the edge of the floor. */
function wallSphere(floorRadius: number) {
  const shellRadius = floorRadius / Math.cos(WALL_FROM);
  return { shellRadius, center: groundHeight(floorRadius) - shellRadius * Math.sin(WALL_FROM) };
}

/** Outline from the middle of the floor, up the round wall, to the opening at the top. */
function shellProfile(floorRadius: number): Vector2[] {
  const { shellRadius, center } = wallSphere(floorRadius);
  const floor = Array.from({ length: STEPS }, (_, i) => {
    const radius = (i / STEPS) * floorRadius;
    return new Vector2(radius, groundHeight(radius));
  });
  const wall = Array.from({ length: STEPS + 1 }, (_, i) => {
    const angle = MathUtils.lerp(WALL_FROM, WALL_TO, i / STEPS);
    return new Vector2(shellRadius * Math.cos(angle), center + shellRadius * Math.sin(angle));
  });
  return [...floor, ...wall];
}

/** Groups of crystals along the far wall, behind the servers. */
function buildCrystals(floorRadius: number, theme: PlanetTheme): BufferGeometry {
  const { shellRadius, center } = wallSphere(floorRadius);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 42; i++) {
    const group = Math.floor(i / 3);
    const angle = ((group - 6.5) / 14) * Math.PI * 1.35 + (seeded(`crystal:a${i}`) - 0.5) * 0.16;
    const distance = floorRadius + 0.1 + seeded(`crystal:d${i}`) * 0.9;
    const height = 1.4 + seeded(`crystal:h${i}`) ** 2 * 2.4;
    const crystal = new ConeGeometry(0.2 + height * 0.1, height, 5, 1).translate(0, height / 2 - 0.4, 0);
    crystal.rotateZ((seeded(`crystal:z${i}`) - 0.5) * 0.5);
    const floor = center - Math.sqrt(shellRadius ** 2 - distance ** 2);
    crystal.translate(Math.sin(angle) * distance, floor, -Math.cos(angle) * distance);
    const flat = paint(crystal, i % 3 ? theme.glow : theme.floor);
    flat.computeVertexNormals();
    parts.push(flat);
  }
  return merge(parts);
}

function buildMotes(floorRadius: number, count: number): BufferGeometry {
  const positions = Array.from({ length: count }, (_, i) => {
    const angle = seeded(`mote:a${i}`) * Math.PI * 2;
    const distance = Math.sqrt(seeded(`mote:d${i}`)) * floorRadius;
    return [Math.sin(angle) * distance, groundHeight(distance) + 1 + seeded(`mote:y${i}`) * 7, Math.cos(angle) * distance];
  });
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(positions.flat(), 3));
}

interface InteriorShellProps {
  interior: PlanetInterior;
  theme: PlanetTheme;
  lowPower: boolean;
  onWalkTo: (point: Tile) => void;
}

/** The hollow planet: curved floor and wall in one piece, crystals and floating lights. */
export function InteriorShell({ interior, theme, lowPower, onWalkTo }: InteriorShellProps) {
  const { rows } = interior;
  const floorRadius = interior.walkRadius + 1.2;
  const motes = useRef<Group>(null);
  const shell = useMemo(() => new LatheGeometry(shellProfile(floorRadius), lowPower ? 36 : 72), [floorRadius, lowPower]);
  const texture = useMemo(
    () => createShellTexture({ theme, rows, floorRadius, lowPower }),
    [theme, rows, floorRadius, lowPower],
  );
  const crystals = useMemo(() => buildCrystals(floorRadius, theme), [floorRadius, theme]);
  const lights = useMemo(() => buildMotes(floorRadius, lowPower ? 30 : 110), [floorRadius, lowPower]);
  const soft = useMemo(() => createGlowTexture(0.15), []);

  // A new set is made for every planet; free the old one.
  useEffect(() => {
    const resources = [shell, texture, crystals, lights, soft];
    return () => resources.forEach((resource) => resource.dispose());
  }, [shell, texture, crystals, lights, soft]);

  useFrame(({ clock }) => {
    if (!motes.current || prefersReducedMotion()) return;
    motes.current.rotation.y = clock.elapsedTime * 0.02;
    motes.current.position.y = Math.sin(clock.elapsedTime * 0.5) * 0.4;
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!isDrag(event)) onWalkTo({ x: event.point.x, z: event.point.z });
  };

  return (
    <>
      {/* Only the inner side is drawn, so the camera can look in from outside. */}
      <mesh geometry={shell} onClick={handleClick}>
        <meshBasicMaterial map={texture} side={BackSide} />
      </mesh>
      <mesh geometry={crystals} raycast={() => null}>
        <meshLambertMaterial vertexColors emissive={theme.wall} emissiveIntensity={0.5} />
      </mesh>
      <group ref={motes}>
        <points geometry={lights} frustumCulled={false} raycast={() => null}>
          <pointsMaterial
            map={soft}
            color={theme.glow}
            size={0.4}
            transparent
            opacity={0.8}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </points>
      </group>
    </>
  );
}
