import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type RefObject } from "react";
import { MathUtils, OrthographicCamera, Vector3 } from "three";
import type { Tile } from "@/lib/pathfinding";
import { ROOM_DEPTH, ROOM_WIDTH, type WorldLayout } from "@/lib/worldLayout";
import type { WorldState } from "@/lib/worldState";
import { CAMERA_DIRECTION, SCREEN_RIGHT, SCREEN_UP } from "./iso";

const DISTANCE = 120;
const CAMPUS_ZOOM = 27;
const MOBILE_CAMPUS_ZOOM = 19;
const MAX_ZOOM = 70;
const MOBILE_WIDTH = 760;
/** Height taken by the dock at the bottom of the screen. */
const DOCK_HEIGHT = 110;
/** How far a screen-vertical step reaches along the tilted ground. */
const GROUND_STRETCH = 1 / CAMERA_DIRECTION.y;
const GROUND_UP = new Vector3(-1, 0, -1).normalize();

interface CameraRigProps {
  layout: WorldLayout;
  state: WorldState;
  /** True when the service screen floats in the world, false when it is a sheet over the page. */
  monitorInWorld: boolean;
  engineerPosition: RefObject<Tile>;
}

/**
 * Fixed-angle camera. Follows the engineer on the campus and frames rooms and servers.
 * On the campus and in rooms it can be dragged; the next walk takes it back to the engineer.
 */
export function CameraRig({ layout, state, monitorInWorld, engineerPosition }: CameraRigProps) {
  const canvas = useThree((three) => three.gl.domElement);
  const focus = useRef<Vector3 | null>(null);
  const currentZoom = useRef(CAMPUS_ZOOM);
  const drag = useRef(new Vector3());
  const zoomFactor = useRef(1);
  const { place, path, target: walkTarget } = state;
  const atService = place.serviceId !== null;

  // A new destination or place drops whatever the user had dragged to.
  useEffect(() => {
    drag.current.set(0, 0, 0);
  }, [path, place.roomId, place.serviceId]);

  useEffect(() => {
    if (atService) return;
    let last: { id: number; x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      if (event.isPrimary) last = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (!last || event.pointerId !== last.id) return;
      const scale = 1 / currentZoom.current;
      drag.current
        .addScaledVector(SCREEN_RIGHT, -(event.clientX - last.x) * scale)
        .addScaledVector(GROUND_UP, (event.clientY - last.y) * scale * GROUND_STRETCH);
      last = { id: last.id, x: event.clientX, y: event.clientY };
    };
    const up = () => {
      last = null;
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomFactor.current = MathUtils.clamp(zoomFactor.current * Math.exp(-event.deltaY * 0.0012), 0.1, 3);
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
  }, [canvas, atService]);

  useFrame(({ camera, size }, rawDelta) => {
    if (!(camera instanceof OrthographicCamera)) return;
    const delta = Math.min(rawDelta, 0.1);
    const { width, height } = size;
    const mobile = width < MOBILE_WIDTH;
    const engineer = engineerPosition.current;
    const room = layout.rooms.find((r) => r.project.id === place.roomId);
    const service = room?.services.find((s) => s.service.id === place.serviceId);
    const target = new Vector3();
    let zoom: number;

    if (service) {
      target.set(service.rack.x, 1.6, service.rack.z + 1.4);
      if (monitorInWorld) {
        // Server on the left, its monitor on the right.
        zoom = Math.min(width / 14, height / 7.2, 122);
        target.addScaledVector(SCREEN_RIGHT, 5.4).addScaledVector(SCREEN_UP, 0.25);
      } else {
        // Server above the sheet that covers the lower part of the page.
        zoom = MathUtils.clamp(height / 17, 34, 60);
        target.addScaledVector(SCREEN_UP, -(height * 0.17) / zoom);
      }
    } else {
      const span = layout.width + layout.depth + 5;
      const overview = Math.min(width / (span * 0.74), (height - DOCK_HEIGHT) / (span * 0.5));
      let base: number;
      if (room) {
        base = MathUtils.clamp(Math.min(width / 18, height / 13), 26, 75);
        target.set(room.origin.x + (ROOM_WIDTH - 1) / 2, 0.6, room.origin.z + (ROOM_DEPTH - 1) / 2);
        if (width / base < 14) target.set(engineer.x, 0.6, room.origin.z + 3);
      } else {
        base = Math.max(overview, mobile ? MOBILE_CAMPUS_ZOOM : CAMPUS_ZOOM);
        target.set(engineer.x, 0, engineer.z);
      }
      const smallest = Math.min(overview, base);
      zoom = MathUtils.clamp(base * zoomFactor.current, smallest, Math.max(MAX_ZOOM, base));
      zoomFactor.current = zoom / base;

      // Never drag further than the edge of the campus.
      target.add(drag.current);
      const x = MathUtils.clamp(target.x, 0, layout.width);
      const z = MathUtils.clamp(target.z, 0, layout.depth);
      drag.current.add({ x: x - target.x, y: 0, z: z - target.z });
      target.set(x, target.y, z);
      target.addScaledVector(SCREEN_UP, -DOCK_HEIGHT / 2 / zoom);
    }

    const jump = !focus.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    focus.current ??= target.clone();
    const ease = jump ? 1 : 1 - Math.exp(-(walkTarget ? 9 : 7) * delta);
    focus.current.lerp(target, ease);
    currentZoom.current = MathUtils.lerp(currentZoom.current, zoom, ease);
    camera.zoom = currentZoom.current;
    camera.position.copy(focus.current).addScaledVector(CAMERA_DIRECTION, DISTANCE);
    camera.lookAt(focus.current);
    camera.updateProjectionMatrix();
  });

  return null;
}
