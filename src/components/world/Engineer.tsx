import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { MathUtils, type Group } from "three";
import type { Tile } from "@/lib/pathfinding";
import { travelSpeed } from "@/lib/travel";
import { createAnimator, DEVELOPER_MODEL, simplifyMaterials, wearHeadphones } from "./developerModel";
import { createBlobTexture } from "./textures";

const MODEL_SCALE = 1.25;
const TURN_SPEED = 18;
const FOOT_HEIGHT = 0.03;

interface EngineerProps {
  spawn: Tile;
  path: Tile[];
  /** Tile to look at while standing, e.g. the selected server. */
  lookAt: Tile | null;
  /** Changes when a method is chosen; plays the reaching animation. */
  selectedMethodId: string | null;
  /** Kept up to date with where the engineer is right now. */
  positionRef: RefObject<Tile>;
  /** World units per second; by default longer walks are faster. */
  speed?: number;
  /** Height of the floor; level by default. */
  heightAt?: (position: Tile) => number;
  onArrive: (path: Tile[]) => void;
}

const LEVEL = () => 0;

export function Engineer({
  spawn,
  path,
  lookAt,
  selectedMethodId,
  positionRef,
  speed,
  heightAt = LEVEL,
  onArrive,
}: EngineerProps) {
  const { scene, animations } = useGLTF(DEVELOPER_MODEL, false, false);
  const root = useRef<Group>(null);
  const model = useRef<Group>(null);
  const walk = useRef({ path, step: 0, speed: travelSpeed(0) });
  const animator = useRef<ReturnType<typeof createAnimator> | null>(null);
  const blob = useMemo(() => createBlobTexture(), []);

  useEffect(() => {
    simplifyMaterials(scene);
    wearHeadphones(scene);
    const created = createAnimator(scene, animations);
    created.gesture("wave");
    animator.current = created;
    return () => {
      created.stop();
      animator.current = null;
    };
  }, [scene, animations]);

  useEffect(() => {
    if (selectedMethodId) animator.current?.gesture("press");
  }, [selectedMethodId]);

  useFrame((_, rawDelta) => {
    if (!root.current || !model.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const position = root.current.position;
    const w = walk.current;
    if (w.path !== path) {
      w.path = path;
      w.step = 0;
      w.speed = speed ?? travelSpeed(path.length);
    }

    const moving = w.step < path.length;
    let heading: number | null = null;
    let budget = w.speed * delta;
    while (budget > 0 && w.step < path.length) {
      const next = path[w.step];
      const dx = next.x - position.x;
      const dz = next.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.001) heading = Math.atan2(dx, dz);
      if (distance <= budget) {
        position.x = next.x;
        position.z = next.z;
        budget -= distance;
        w.step += 1;
        positionRef.current = { x: next.x, z: next.z };
        if (w.step === path.length) onArrive(path);
      } else {
        position.x += (dx / distance) * budget;
        position.z += (dz / distance) * budget;
        budget = 0;
      }
    }
    position.y = FOOT_HEIGHT + heightAt(position);
    if (moving) positionRef.current = { x: position.x, z: position.z };

    if (!moving && lookAt) heading = Math.atan2(lookAt.x - position.x, lookAt.z - position.z);
    if (heading !== null) {
      const turn = MathUtils.euclideanModulo(heading - model.current.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      model.current.rotation.y += turn * Math.min(1, TURN_SPEED * delta);
    }
    animator.current?.update(delta, moving, w.speed);
  });

  return (
    <group ref={root} position={[spawn.x, FOOT_HEIGHT, spawn.z]}>
      <group ref={model} rotation={[0, Math.PI / 4, 0]} scale={MODEL_SCALE}>
        <primitive object={scene} />
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.5, 1.5]} />
        <meshBasicMaterial map={blob} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

useGLTF.preload(DEVELOPER_MODEL, false, false);
