import { useThree } from "@react-three/fiber";
import { useEffect, type RefObject } from "react";
import { MathUtils, Vector3, type PerspectiveCamera } from "three";

export const FOV = 42;
export const DOCK_HEIGHT = 150;
const TAU = Math.PI * 2;

/** Part of the page covered while a method is open: beside the server, or a sheet below it. */
export type PanelSide = "side" | "sheet";

/** Where the user wants to look from; changed by dragging, zooming and by going somewhere. */
export interface OrbitGoal {
  yaw: number;
  pitch: number;
  zoom: number;
}

export interface OrbitLimits {
  yaw: [number, number];
  pitch: [number, number];
  zoom: [number, number];
}

/** What the camera shows right now; `x` and `y` shift the picture by pixels. */
export interface CameraView {
  focus: Vector3;
  yaw: number;
  pitch: number;
  distance: number;
  x: number;
  y: number;
}

/** The angle equal to `to` that takes the shortest way round from `from`. */
export const nearestTurn = (from: number, to: number) =>
  from + MathUtils.euclideanModulo(to - from + Math.PI, TAU) - Math.PI;

/** Same numbers as `.panel` and `.sheet` in GalaxyWorld.module.css. */
export function coveredPixels(panel: PanelSide, width: number, height: number) {
  return panel === "side"
    ? { x: MathUtils.clamp(width * 0.54, 700, 900) + 24, y: 0 }
    : { x: 0, y: height * 0.54 };
}

/** Distance at which an area of `halfWidth` x `halfHeight` fits into `width` x `height` pixels of the page. */
export function fitDistance(halfWidth: number, halfHeight: number, width: number, height: number, pageHeight: number) {
  return (Math.max(halfWidth / width, halfHeight / height) * pageHeight) / Math.tan(MathUtils.degToRad(FOV / 2));
}

/** Moves every value of `view` towards `next`; `share` is how much of the way, per value. */
export function easeView(view: CameraView, next: CameraView, share: { focus: number; turn: number; distance: number }) {
  view.focus.lerp(next.focus, share.focus);
  view.yaw = MathUtils.lerp(view.yaw, next.yaw, share.turn);
  view.pitch = MathUtils.lerp(view.pitch, next.pitch, share.turn);
  view.distance = Math.exp(MathUtils.lerp(Math.log(view.distance), Math.log(next.distance), share.distance));
  view.x = MathUtils.lerp(view.x, next.x, share.distance);
  view.y = MathUtils.lerp(view.y, next.y, share.distance);
}

export function showView(camera: PerspectiveCamera, view: CameraView, width: number, height: number, fov = FOV) {
  const { focus, yaw, pitch, distance } = view;
  camera.position.set(
    focus.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    focus.y + Math.sin(pitch) * distance,
    focus.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(focus);
  camera.fov = fov;
  camera.aspect = width / height;
  camera.setViewOffset(width, height, view.x, view.y, width, height);
}

/** Dragging turns the view, the wheel and pinching zoom. */
export function useOrbitControls(goalRef: RefObject<OrbitGoal>, limits: OrbitLimits, enabled = true) {
  const canvas = useThree((three) => three.gl.domElement);
  useEffect(() => {
    if (!enabled) return;
    const pointers = new Map<number, { x: number; y: number }>();
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const zoomBy = (factor: number) => {
      goalRef.current.zoom = MathUtils.clamp(goalRef.current.zoom * factor, ...limits.zoom);
    };
    const down = (event: PointerEvent) => pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const move = (event: PointerEvent) => {
      const last = pointers.get(event.pointerId);
      if (!last) return;
      const before = pointers.size === 2 ? spread() : 0;
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        zoomBy(before / Math.max(1, spread()));
      } else {
        goalRef.current.yaw = MathUtils.clamp(goalRef.current.yaw - dx * 0.005, ...limits.yaw);
        goalRef.current.pitch = MathUtils.clamp(goalRef.current.pitch + dy * 0.004, ...limits.pitch);
      }
    };
    const up = (event: PointerEvent) => pointers.delete(event.pointerId);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomBy(Math.exp(event.deltaY * 0.0011));
    };
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
    };
  }, [canvas, enabled, goalRef, limits]);
}
