import { useGLTF } from "@react-three/drei";
import { useMemo, useState } from "react";
import type { Texture } from "three";
import { SHIP_SPOT } from "@/lib/planetInterior";
import { isDrag, setCursor } from "../world/iso";
import { ScreenLabel } from "./ScreenLabel";
import { fitShip, SHIP_MODEL } from "./shipModel";

const SHIP_LENGTH = 3.6;

interface ParkedShipProps {
  pad: Texture;
  color: string;
  onLeave: () => void;
}

/** The ship waits inside the planet as well; clicking it flies back out. */
export function ParkedShip({ pad, color, onLeave }: ParkedShipProps) {
  const { scene } = useGLTF(SHIP_MODEL, false, false);
  // Measured on the copy: the original sits in a moving, scaled group.
  const { model, fit } = useMemo(() => {
    const copy = scene.clone();
    return { model: copy, fit: fitShip(copy, SHIP_LENGTH) };
  }, [scene]);
  const [hovered, setHovered] = useState(false);
  const hover = (next: boolean) => {
    setHovered(next);
    setCursor(next);
  };
  return (
    <group position={[SHIP_SPOT.x, 0, SHIP_SPOT.z]}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[2, 2.2, 0.5, 48]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.46, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[2, 48]} />
        <meshBasicMaterial map={pad} />
      </mesh>
      <group
        position={[0, 1.15, 0]}
        rotation={[0, -2.5, 0]}
        onPointerOver={(event) => {
          event.stopPropagation();
          hover(true);
        }}
        onPointerOut={() => hover(false)}
        onClick={(event) => {
          event.stopPropagation();
          if (!isDrag(event)) onLeave();
        }}
      >
        <group position={fit.offset} scale={fit.scale}>
          <primitive object={model} />
        </group>
      </group>
      <ScreenLabel text="Gezegenden çık" pixels={24} strong={hovered} follow={(out) => out.set(2.4, -0.5, 1.2)} />
    </group>
  );
}
