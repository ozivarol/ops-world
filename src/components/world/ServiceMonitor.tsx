import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, MathUtils, type Group } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Tile } from "@/lib/pathfinding";
import { ServiceScreen, type ServiceScreenProps } from "../service/ServiceScreen";
import { CAMERA_DIRECTION, FACE_CAMERA, SCREEN_RIGHT, SCREEN_UP } from "./iso";
import styles from "./ServiceMonitor.module.css";

/** CSS pixels of the page shown on the monitor, and its size in world units. */
const PIXELS = { width: 1000, height: 640 };
const WIDTH = 9;
const HEIGHT = (WIDTH * PIXELS.height) / PIXELS.width;
const BEZEL = 0.16;

/** Light beam from the server to the monitor edge, in monitor-local units. */
function createBeam(): BufferGeometry {
  const left = -WIDTH / 2 - BEZEL;
  const beam = new BufferGeometry();
  const corners = [left - 1.2, 0.3, 0, left, -HEIGHT / 2, 0, left, HEIGHT / 2, 0];
  beam.setAttribute("position", new Float32BufferAttribute(corners, 3));
  return beam;
}

/** A 3D monitor that opens beside the server, with the service screen as live HTML on it. */
export function ServiceMonitor({ rack, ...screen }: ServiceScreenProps & { rack: Tile }) {
  const root = useRef<Group>(null);
  const frame = useMemo(() => new RoundedBoxGeometry(WIDTH + BEZEL * 2, HEIGHT + BEZEL * 2, 0.2, 3, 0.1), []);
  const beam = useMemo(() => createBeam(), []);

  // Moving towards an orthographic camera changes nothing but depth, so this keeps it in front of other servers.
  const position = useMemo(
    () =>
      SCREEN_RIGHT.clone()
        .multiplyScalar(7.4)
        .addScaledVector(SCREEN_UP, 0.1)
        .addScaledVector(CAMERA_DIRECTION, 14)
        .add({ x: rack.x, y: 1.6, z: rack.z + 1.4 }),
    [rack],
  );

  useFrame((_, delta) => {
    if (root.current) root.current.scale.setScalar(MathUtils.damp(root.current.scale.x, 1, 14, Math.min(delta, 0.1)));
  });

  return (
    <group position={position}>
      <group ref={root} rotation={FACE_CAMERA} scale={0.2}>
        <mesh geometry={beam}>
          <meshBasicMaterial color="#8fd4ff" transparent opacity={0.13} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh geometry={frame} position={[0, 0, -0.11]}>
          <meshLambertMaterial color="#3a4763" />
        </mesh>
      </group>
      <Html center distanceFactor={WIDTH / PIXELS.width} zIndexRange={[9, 6]}>
        <div className={styles.page} style={PIXELS}>
          <ServiceScreen {...screen} />
        </div>
      </Html>
    </group>
  );
}
