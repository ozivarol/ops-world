import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import type { RoomPlacement, WorldLayout } from "@/lib/worldLayout";
import { flattenModel } from "./geometry";
import { InstancedModel, type Placement } from "./InstancedModel";
import { buildBushGeometry, buildTreeGeometry } from "./roomGeometry";

const PLANT = "/models/plant.glb";
const DESK = "/models/desk.glb";
const CHAIR = "/models/chair.glb";

function useFlatModel(path: string, height: number) {
  const { scene } = useGLTF(path, false, false);
  return useMemo(() => flattenModel(scene, height), [scene, height]);
}

/** Desk, chair and plants of all rooms. */
export function Furniture({ rooms }: { rooms: RoomPlacement[] }) {
  const plant = useFlatModel(PLANT, 1.35);
  const desk = useFlatModel(DESK, 0.83);
  const chair = useFlatModel(CHAIR, 1.15);
  const places = useMemo(
    () => ({
      plants: rooms.flatMap((r) => r.plants).map((p, i): Placement => ({ ...p, rotation: i * 1.3 })),
      desks: rooms.map((r): Placement => ({ ...r.desk, rotation: Math.PI / 2 })),
      chairs: rooms.map((r, i): Placement => ({ ...r.chair, rotation: Math.PI / 2 + (i % 2 ? 0.35 : -0.3) })),
    }),
    [rooms],
  );
  return (
    <>
      <InstancedModel geometry={plant} placements={places.plants} castShadow />
      <InstancedModel geometry={desk} placements={places.desks} castShadow receiveShadow />
      <InstancedModel geometry={chair} placements={places.chairs} castShadow />
    </>
  );
}

/** Trees behind the rooms, low bushes in front so nothing is hidden. */
export function Greenery({ layout }: { layout: WorldLayout }) {
  const tree = useMemo(() => buildTreeGeometry(), []);
  const bush = useMemo(() => buildBushGeometry(), []);
  const { trees, bushes } = useMemo(() => {
    const along = (length: number, step: number) => Array.from({ length: Math.ceil(length / step) }, (_, i) => i * step);
    const vary = (i: number) => ({ rotation: i * 2.1, scale: 0.85 + ((i * 37) % 10) / 28 });
    return {
      trees: [
        ...along(layout.width, 3.1).map((x, i) => ({ x, z: -1.75, ...vary(i) })),
        ...along(layout.depth, 3.3).map((z, i) => ({ x: -1.75, z: z + 1, ...vary(i + 5) })),
      ],
      bushes: [
        ...along(layout.width, 3.7).map((x, i) => ({ x: x + 1, z: layout.depth + 0.7, ...vary(i + 3) })),
        ...along(layout.depth, 3.9).map((z, i) => ({ x: layout.width + 0.7, z, ...vary(i + 8) })),
      ],
    };
  }, [layout]);
  return (
    <>
      <InstancedModel geometry={tree} placements={trees} castShadow />
      <InstancedModel geometry={bush} placements={bushes} castShadow />
    </>
  );
}

[PLANT, DESK, CHAIR].forEach((path) => useGLTF.preload(path, false, false));
