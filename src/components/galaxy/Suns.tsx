import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
  type InstancedMesh,
} from "three";
import type { GalaxyLayout } from "@/lib/galaxyLayout";
import { seeded } from "@/lib/seeded";
import { createGlowTexture, createSunTexture } from "./spaceTextures";

const SUN_COLORS = ["#ffd98a", "#ffc07a", "#fff3d6", "#dcebff", "#ffcfae"];
const ORBIT_SEGMENTS = 96;
const matrix = new Matrix4();
const position = new Vector3();
const scale = new Vector3();
const upright = new Quaternion();

/** One sun per project, its glow, and the orbits around it. */
export function Suns({ layout, lowPower }: { layout: GalaxyLayout; lowPower: boolean }) {
  const { systems } = layout;
  const suns = useRef<InstancedMesh>(null);
  const glows = useRef<InstancedMesh>(null);
  const surface = useMemo(() => createSunTexture(), []);
  const glow = useMemo(() => createGlowTexture(0.22), []);

  const orbits = useMemo(() => {
    const points: number[] = [];
    for (const { center, orbits: radii } of systems) {
      for (const radius of radii) {
        for (let i = 0; i < ORBIT_SEGMENTS; i++) {
          for (const step of [i, i + 1]) {
            const angle = (step / ORBIT_SEGMENTS) * Math.PI * 2;
            points.push(center.x + Math.cos(angle) * radius, center.y, center.z + Math.sin(angle) * radius);
          }
        }
      }
    }
    return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  }, [systems]);

  useLayoutEffect(() => {
    systems.forEach(({ project, center, sunRadius }, i) => {
      const color = new Color(SUN_COLORS[Math.floor(seeded(`${project.id}:sun`) * SUN_COLORS.length)]);
      position.set(center.x, center.y, center.z);
      suns.current?.setMatrixAt(i, matrix.compose(position, upright, scale.setScalar(sunRadius)));
      suns.current?.setColorAt(i, color);
      glows.current?.setColorAt(i, color);
    });
    if (suns.current) suns.current.instanceMatrix.needsUpdate = true;
  }, [systems]);

  // Glows always face the camera.
  useFrame(({ camera }) => {
    if (!glows.current) return;
    for (let i = 0; i < systems.length; i++) {
      const { center, sunRadius } = systems[i];
      position.set(center.x, center.y, center.z);
      glows.current.setMatrixAt(i, matrix.compose(position, camera.quaternion, scale.setScalar(sunRadius * 6.4)));
    }
    glows.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <lineSegments geometry={orbits} frustumCulled={false} raycast={() => null}>
        <lineBasicMaterial color="#9db8ff" transparent opacity={0.2} depthWrite={false} />
      </lineSegments>
      <instancedMesh ref={suns} args={[undefined, undefined, systems.length]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={lowPower ? [1, 18, 12] : [1, 40, 24]} />
        <meshBasicMaterial map={surface} />
      </instancedMesh>
      <instancedMesh ref={glows} args={[undefined, undefined, systems.length]} frustumCulled={false} raycast={() => null}>
        <planeGeometry />
        <meshBasicMaterial map={glow} transparent opacity={0.75} blending={AdditiveBlending} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
