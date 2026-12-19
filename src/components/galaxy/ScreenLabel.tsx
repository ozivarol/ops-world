import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { PerspectiveCamera, Vector3, type Group } from "three";
import { TextPlane } from "../world/TextPlane";

const world = new Vector3();

interface ScreenLabelProps {
  text: string;
  badge?: { text: string; color: string };
  font?: "display" | "mono";
  /** Height on the screen, whatever the distance. */
  pixels: number;
  /** Writes the point (relative to the parent) the label belongs to; called every frame because planets move. */
  follow: (out: Vector3) => void;
  strong?: boolean;
}

/** World size of one pixel at distance 1. */
export const pixelSize = (camera: PerspectiveCamera, screenHeight: number) =>
  (2 * Math.tan((camera.fov * Math.PI) / 360)) / screenHeight;

/** A name tag that always faces the camera and keeps its size on screen. */
export function ScreenLabel({ text, badge, font, pixels, follow, strong = false }: ScreenLabelProps) {
  const group = useRef<Group>(null);
  useFrame(({ camera, size }) => {
    if (!group.current || !(camera instanceof PerspectiveCamera)) return;
    follow(group.current.position);
    group.current.updateWorldMatrix(true, false);
    const distance = camera.position.distanceTo(group.current.getWorldPosition(world));
    group.current.scale.setScalar(distance * pixelSize(camera, size.height) * pixels);
    group.current.quaternion.copy(camera.quaternion);
  });
  return (
    <group ref={group}>
      <group position={[0, 0.75, 0]}>
        <TextPlane
          text={text}
          badge={badge}
          font={font}
          height={1}
          color={strong ? "#22304a" : "#eef3ff"}
          background={strong ? "#ffffff" : "rgb(20 32 62 / 0.82)"}
          onTop
        />
      </group>
    </group>
  );
}
