import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import type { PlanetInterior, Station } from "@/lib/planetInterior";
import {
  coveredPixels,
  DOCK_HEIGHT,
  easeView,
  fitDistance,
  nearestTurn,
  showView,
  useOrbitControls,
  type CameraView,
  type OrbitLimits,
  type PanelSide,
} from "./cameraControls";
import { prefersReducedMotion } from "./motion";

/** Breadcrumb above, and the bubble over the server. */
const BUBBLE_HEIGHT = 190;
const LIMITS: OrbitLimits = { yaw: [-1.7, 1.7], pitch: [0.12, 1.3], zoom: [0.35, 1.25] };
export const OVERVIEW_PITCH = 0.5;

interface InteriorCameraProps {
  interior: PlanetInterior;
  /** The server the developer uses or runs to. */
  station: Station | null;
  panel: PanelSide;
}

/** Shows all servers of the planet, or one of them beside the open screen. */
export function InteriorCamera({ interior, station, panel }: InteriorCameraProps) {
  const focusKey = station?.method.id ?? "overview";
  const goalRef = useRef({ key: "", yaw: 0, pitch: OVERVIEW_PITCH, zoom: 1 });
  const viewRef = useRef<CameraView | null>(null);
  useOrbitControls(goalRef, LIMITS);

  useFrame(({ camera, size }, rawDelta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { width, height } = size;
    const g = goalRef.current;
    if (g.key !== focusKey) {
      g.key = focusKey;
      g.zoom = 1;
      // A little from the side, so the developer does not stand in front of the server.
      g.yaw = station ? nearestTurn(g.yaw, station.rotation + (station.rotation > 0 ? -0.55 : 0.55)) : 0;
      // Steeper at the back rows, to look over the servers in front of them.
      g.pitch = station ? (station.y > 1 ? 0.5 : 0.3) : OVERVIEW_PITCH;
    }

    const focus = new Vector3();
    let distance: number;
    let shift: { x: number; y: number };
    if (station) {
      const open = coveredPixels(panel, width, height);
      focus.set((station.x + station.stand.x) / 2, station.y + 1.35, (station.z + station.stand.z) / 2);
      distance = fitDistance(2.5, 1.6, width - open.x, height - open.y - BUBBLE_HEIGHT, height);
      shift = { x: open.x / 2, y: (open.y - BUBBLE_HEIGHT) / 2 };
    } else {
      const reach = interior.walkRadius;
      focus.set(0, 1.4, (6.5 - reach) / 2);
      distance = fitDistance(reach + 1, (reach + 6.5) * 0.36, width, height - DOCK_HEIGHT - 60, height);
      // An upright screen has room to spare; leave it above, where the bubble is.
      shift = { x: 0, y: height > width ? -10 : (DOCK_HEIGHT - 50) / 2 };
    }

    const next = { focus, yaw: g.yaw, pitch: g.pitch, distance: distance * g.zoom, ...shift };
    const still = prefersReducedMotion();
    // Starts high above the ground, so arriving feels like coming down through the clouds.
    const view = (viewRef.current ??= { ...next, focus: focus.clone(), pitch: 1.1, distance: distance * 1.5 });
    const share = still ? 1 : 1 - Math.exp(-6 * Math.min(rawDelta, 0.1));
    easeView(view, next, { focus: share, turn: share, distance: share });
    showView(camera, view, width, height);
  });

  return null;
}
