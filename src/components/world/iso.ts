import { Euler, Matrix4, Vector3 } from "three";

/** Unit vector from the focus point towards the fixed isometric camera. */
export const CAMERA_DIRECTION = new Vector3(1, 0.95, 1).normalize();
export const SCREEN_RIGHT = new Vector3(1, 0, -1).normalize();
export const SCREEN_UP = new Vector3().crossVectors(CAMERA_DIRECTION, SCREEN_RIGHT).normalize();

/** Rotation that makes a plane face the camera. The camera never turns, so this is constant. */
export const FACE_CAMERA = new Euler().setFromRotationMatrix(
  new Matrix4().lookAt(CAMERA_DIRECTION, new Vector3(), new Vector3(0, 1, 0)),
);

/** The browser also fires a click after dragging the camera; those must not walk anywhere. */
export const isDrag = (event: { delta: number }) => event.delta > 6;

export function setCursor(pointer: boolean) {
  document.body.style.cursor = pointer ? "pointer" : "";
}
