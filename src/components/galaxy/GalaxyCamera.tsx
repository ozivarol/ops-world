import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { planetViewAngle } from "@/lib/galaxyFlight";
import { planetPosition, type GalaxyLayout } from "@/lib/galaxyLayout";
import { isInsidePlanet, type GalaxyState } from "@/lib/galaxyState";
import {
  DOCK_HEIGHT,
  easeView,
  fitDistance,
  FOV,
  nearestTurn,
  showView,
  useOrbitControls,
  type CameraView,
  type OrbitLimits,
} from "./cameraControls";
import { prefersReducedMotion, type GalaxyMotion } from "./motion";

/** Extra width of view at full speed. */
const FOV_BOOST = 16;
const PITCH = { galaxy: 0.92, system: 0.78, flight: 0.34 };
const LIMITS: OrbitLimits = { yaw: [-Infinity, Infinity], pitch: [0.08, 1.45], zoom: [0.35, 1.5] };

interface GalaxyCameraProps {
  layout: GalaxyLayout;
  state: GalaxyState;
  radiusOf: (serviceId: string) => number;
  motionRef: RefObject<GalaxyMotion>;
}

/** Frames the galaxy or a system, and follows the ship into a planet. Rests while inside one. */
export function GalaxyCamera({ layout, state, radiusOf, motionRef }: GalaxyCameraProps) {
  const { place, target } = state;
  const resting = isInsidePlanet(state);
  const focusKey = target ? `fly:${target.roomId}:${target.serviceId}` : `${place.roomId}:${place.serviceId}`;
  const goalRef = useRef({ key: "", yaw: 0, pitch: PITCH.galaxy, zoom: 1 });
  const viewRef = useRef<CameraView | null>(null);
  useOrbitControls(goalRef, LIMITS, !resting);

  useFrame(({ camera, size }, rawDelta) => {
    if (resting || !(camera instanceof PerspectiveCamera)) return;
    const delta = Math.min(rawDelta, 0.1);
    const { width, height } = size;
    const portrait = height > width;
    const destination = target ?? place;
    const system = layout.systems.find((s) => s.project.id === destination.roomId);
    const planet = system?.planets.find((p) => p.service.id === destination.serviceId);
    const focus = new Vector3();
    if (system) focus.copy(system.center);
    if (system && planet) planetPosition(system, planet, motionRef.current.orbitTime, focus);

    const g = goalRef.current;
    if (g.key !== focusKey) {
      g.key = focusKey;
      g.zoom = 1;
      if (system && planet) {
        // Shortest way round to the sunny side.
        g.yaw = nearestTurn(g.yaw, planetViewAngle(system, focus));
        g.pitch = PITCH.flight;
      } else {
        g.pitch = system ? PITCH.system : PITCH.galaxy;
        // The galaxy is wider than deep; on an upright screen its long side goes up.
        if (!system && portrait) g.yaw = nearestTurn(g.yaw, Math.PI / 2);
      }
    }

    const fitted = (halfWidth: number, halfHeight: number, chrome: number) =>
      fitDistance(halfWidth, halfHeight, width, height - chrome, height);
    let distance: number;
    if (system && planet) {
      // So close that the planet fills the picture: the ship dives into it.
      distance = radiusOf(planet.service.id) * 1.5;
    } else if (system) {
      distance = fitted(system.radius * 1.12, system.radius * Math.sin(PITCH.system) * 1.16, DOCK_HEIGHT + 50);
    } else {
      const { extent } = layout;
      const [across, along] = portrait ? [extent.z, extent.x] : [extent.x, extent.z];
      distance = fitted(across * 1.04, along * Math.sin(PITCH.galaxy) * 1.12, DOCK_HEIGHT + 10);
    }
    distance *= g.zoom;

    if (target) {
      // Stay behind the ship, then settle on the destination.
      const settle = MathUtils.smoothstep(motionRef.current.progress, 0.55, 1);
      focus.lerpVectors(motionRef.current.ship, focus, settle);
      distance = MathUtils.lerp(14, distance, settle);
    }

    const next = { focus, yaw: g.yaw, pitch: g.pitch, distance, x: 0, y: (DOCK_HEIGHT - 10) / 2 };
    const jump = viewRef.current === null || prefersReducedMotion();
    const view = (viewRef.current ??= { ...next, focus: focus.clone() });
    const share = (speed: number) => (jump ? 1 : 1 - Math.exp(-speed * delta));
    easeView(view, next, {
      focus: share(target ? 11 : 6),
      turn: share(target ? 4 : 8),
      distance: share(target && planet ? 9 : 4.5),
    });
    showView(camera, view, width, height, FOV + (jump ? 0 : motionRef.current.thrust * FOV_BOOST));
  });

  return null;
}
