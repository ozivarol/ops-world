import type { ThreeElements } from "@react-three/fiber";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { Object3D, type BufferGeometry, type InstancedMesh } from "three";

export interface Placement {
  x: number;
  /** Height of the floor; 0 unless given. */
  y?: number;
  z: number;
  rotation?: number;
  scale?: number;
}

type InstancedModelProps = Omit<ThreeElements["instancedMesh"], "args" | "ref"> & {
  geometry: BufferGeometry;
  placements: Placement[];
  meshRef?: RefObject<InstancedMesh | null>;
};

/** Draws one geometry at many places with a single draw call. Children supply the material. */
export function InstancedModel({ geometry, placements, meshRef, children, ...props }: InstancedModelProps) {
  const ownRef = useRef<InstancedMesh>(null);
  const mesh = meshRef ?? ownRef;

  useLayoutEffect(() => {
    if (!mesh.current) return;
    const dummy = new Object3D();
    placements.forEach(({ x, y = 0, z, rotation = 0, scale = 1 }, i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.y = rotation;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [mesh, geometry, placements]);

  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, placements.length]} {...props}>
      {children ?? <meshLambertMaterial vertexColors />}
    </instancedMesh>
  );
}
