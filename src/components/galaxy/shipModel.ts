import { Box3, Vector3, type Object3D } from "three";

export const SHIP_MODEL = "/models/ship.glb";

/** Scale and offset that centre the model and bring it to a known length; its own units are arbitrary. */
export function fitShip(model: Object3D, length: number) {
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const scale = length / Math.max(size.x, size.y, size.z);
  return { scale, offset: box.getCenter(new Vector3()).multiplyScalar(-scale) };
}
