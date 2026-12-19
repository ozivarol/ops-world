import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { Object3D } from "three";
import type { WorldLayout } from "@/lib/worldLayout";

/** Shadow-casting light aimed at the middle of the world. */
export function Sun({ layout }: { layout: WorldLayout }) {
  const [target] = useState(() => new Object3D());
  const x = (layout.width - 1) / 2;
  const z = (layout.depth - 1) / 2;
  const reach = Math.hypot(layout.width, layout.depth) / 2 + 4;

  return (
    <>
      <primitive object={target} position={[x, 0, z]} />
      <directionalLight
        position={[x + 27, 90, z + 60]}
        target={target}
        color="#fff3dc"
        intensity={2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-normalBias={0.04}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, 1, 260]} />
      </directionalLight>
    </>
  );
}

/**
 * Freezes the shadow map after a few frames: nothing that casts a shadow ever moves.
 * Mount it together with the last shadow casters to load.
 */
export function StaticShadows() {
  const frames = useRef(0);
  useFrame(({ gl }) => {
    if (frames.current > 3) return;
    frames.current += 1;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  });
  return null;
}
