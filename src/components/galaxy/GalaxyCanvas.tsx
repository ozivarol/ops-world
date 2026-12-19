import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { BackSide, MathUtils, PerspectiveCamera } from "three";
import { planetPosition, planetRadius, type GalaxyLayout, type PlanetPlacement, type SystemPlacement } from "@/lib/galaxyLayout";
import { pickFromGalaxy, type GalaxyPick } from "@/lib/galaxyPick";
import { isInsidePlanet, type GalaxyState } from "@/lib/galaxyState";
import { severityOf, STATUS_UI } from "@/lib/health";
import { CAMPUS, type Place } from "@/lib/worldState";
import type { HealthStatus, MethodHealth, ServiceHealth } from "@/types/metrics";
import { isDrag, setCursor } from "../world/iso";
import type { PanelSide } from "./cameraControls";
import { DeepSpace } from "./DeepSpace";
import { GalaxyCamera } from "./GalaxyCamera";
import { createMotion, type GalaxyMotion } from "./motion";
import { PlanetInside } from "./PlanetInside";
import { Planets } from "./Planets";
import { PLANET_THEMES } from "./planetThemes";
import { pixelSize, ScreenLabel } from "./ScreenLabel";
import { Ship } from "./Ship";
import { Suns } from "./Suns";
import { Veil } from "./Veil";

/** With more planets than this, only the troubled and the hovered ones carry their name. */
const MAX_LABELLED_PLANETS = 12;
const PICK_TOLERANCE_PIXELS = 13;
/** Below this width the names of all projects would cover each other. */
const ALL_NAMES_WIDTH = 760;

interface GalaxyCanvasProps {
  layout: GalaxyLayout;
  state: GalaxyState;
  healthById: Map<string, ServiceHealth>;
  statusByProject: Map<string, HealthStatus | null>;
  /** Methods of the service whose planet is being visited. */
  methodHealthById: Map<string, MethodHealth>;
  lowPower: boolean;
  panel: PanelSide;
  onGoTo: (place: Place) => void;
  onArrive: (target: Place) => void;
}

export function GalaxyCanvas(props: GalaxyCanvasProps) {
  const maxDpr = props.lowPower ? 0.6 : Math.min(window.devicePixelRatio, 2);
  const minDpr = props.lowPower ? 0.4 : Math.min(maxDpr, 1);
  const [quality, setQuality] = useState(1);
  return (
    <Canvas
      flat
      dpr={MathUtils.lerp(minDpr, maxDpr, quality)}
      gl={{ antialias: !props.lowPower, powerPreference: "high-performance" }}
      camera={{ position: [0, 150, 120], fov: 42, near: 0.2, far: 1400 }}
    >
      <PerformanceMonitor flipflops={3} factor={1} step={0.25} onChange={({ factor }) => setQuality(factor)} />
      <Galaxy {...props} />
    </Canvas>
  );
}

function Galaxy(props: GalaxyCanvasProps) {
  const { layout, state, healthById, statusByProject, methodHealthById, lowPower, panel, onGoTo, onArrive } = props;
  const { place, target } = state;
  const inside = isInsidePlanet(state);
  const motionRef = useRef<GalaxyMotion>(createMotion());
  const [hovered, setHovered] = useState<GalaxyPick | null>(null);
  const radiusOf = useCallback((id: string) => planetRadius(healthById.get(id)?.requestsPerMinute), [healthById]);

  const system = layout.systems.find((s) => s.project.id === place.roomId);
  const visited = system?.planets.find((p) => p.service.id === place.serviceId);
  const entered = layout.systems.flatMap((s) => s.planets).find((p) => p.service.id === target?.serviceId);
  // Remembered, because the clouds are still there after leaving.
  const [lastKind, setLastKind] = useState<number | null>(null);
  const kind = (entered ?? visited)?.kind ?? lastKind;
  if (kind !== lastKind) setLastKind(kind);

  useEffect(() => () => setCursor(false), []);

  const pick = (event: ThreeEvent<PointerEvent> | ThreeEvent<MouseEvent>) =>
    pickFromGalaxy(layout, event.ray, {
      currentRoomId: place.roomId,
      orbitTime: motionRef.current.orbitTime,
      radiusOf: (id) => radiusOf(id) * (motionRef.current.presence.get(id) ?? 1),
      tolerance:
        event.camera instanceof PerspectiveCamera
          ? pixelSize(event.camera, window.innerHeight) * PICK_TOLERANCE_PIXELS
          : 0,
    });

  const hover = (next: GalaxyPick | null) => {
    if (next?.system === hovered?.system && next?.planet === hovered?.planet) return;
    setHovered(next);
    setCursor(next !== null);
  };

  return (
    <>
      <ambientLight intensity={1.5} />
      <directionalLight position={[40, 60, 50]} intensity={2.4} />
      <DeepSpace layout={layout} lowPower={lowPower} starsOnly={inside} />
      {/* Stays loaded while inside a planet, so leaving it is instant. */}
      <group visible={!inside}>
        <Suns layout={layout} lowPower={lowPower} />
        <Planets
          layout={layout}
          healthById={healthById}
          radiusOf={radiusOf}
          motionRef={motionRef}
          visitedId={target?.serviceId ?? place.serviceId}
          held={Boolean(hovered?.planet)}
          lowPower={lowPower}
        />
        {/* Own boundary, so the galaxy shows up before the models have loaded. */}
        <Suspense fallback={null}>
          <Ship
            layout={layout}
            target={inside ? null : target}
            radiusOf={radiusOf}
            motionRef={motionRef}
            onArrive={onArrive}
          />
        </Suspense>
      </group>

      {/* Catches every click in space, and works out what was meant from the ray. */}
      {!inside && (
        <mesh
          visible={false}
          onPointerMove={(event) => event.buttons === 0 && hover(pick(event))}
          onPointerOut={() => hover(null)}
          onClick={(event) => {
            const hit = isDrag(event) ? null : pick(event);
            if (!hit) return;
            hover(null);
            onGoTo({ ...CAMPUS, roomId: hit.system.project.id, serviceId: hit.planet?.service.id ?? null });
          }}
        >
          <boxGeometry args={[1200, 1200, 1200]} />
          <meshBasicMaterial side={BackSide} />
        </mesh>
      )}

      {!visited && !target && (
        <Labels
          layout={layout}
          current={system ?? null}
          hovered={hovered}
          healthById={healthById}
          statusByProject={statusByProject}
          radiusOf={radiusOf}
          motionRef={motionRef}
        />
      )}

      {inside && visited && (
        <Suspense fallback={null}>
          <PlanetInside
            key={visited.service.id}
            service={visited.service}
            kind={visited.kind}
            health={healthById.get(visited.service.id)}
            methodHealthById={methodHealthById}
            methodId={place.methodId}
            targetId={target?.methodId ?? null}
            panel={panel}
            lowPower={lowPower}
            onSelectMethod={(methodId) => onGoTo({ ...place, methodId })}
            onReached={(methodId) => target?.methodId === methodId && onArrive(target)}
            onLeave={() => onGoTo({ ...CAMPUS, roomId: place.roomId })}
          />
        </Suspense>
      )}
      <GalaxyCamera layout={layout} state={state} radiusOf={radiusOf} motionRef={motionRef} />
      <Veil
        color={kind === null ? null : PLANET_THEMES[kind].wall}
        inside={inside}
        entering={!inside && Boolean(target?.serviceId)}
        motionRef={motionRef}
      />
    </>
  );
}

interface LabelsProps {
  layout: GalaxyLayout;
  current: SystemPlacement | null;
  hovered: GalaxyPick | null;
  healthById: Map<string, ServiceHealth>;
  statusByProject: Map<string, HealthStatus | null>;
  radiusOf: (serviceId: string) => number;
  motionRef: RefObject<GalaxyMotion>;
}

/** Project names from outside, service names inside a system. */
function Labels({ layout, current, hovered, healthById, statusByProject, radiusOf, motionRef }: LabelsProps) {
  const narrow = useThree((three) => three.size.width < ALL_NAMES_WIDTH);
  const badgeOf = (status: HealthStatus | null | undefined) =>
    status ? { text: STATUS_UI[status].icon, color: STATUS_UI[status].color } : undefined;

  if (!current) {
    const isNamed = (system: SystemPlacement) =>
      !narrow || hovered?.system === system || severityOf(statusByProject.get(system.project.id)) > 0;
    return layout.systems.filter(isNamed).map((system) => (
      <ScreenLabel
        key={system.project.id}
        text={system.project.name}
        badge={badgeOf(statusByProject.get(system.project.id))}
        pixels={24}
        strong={hovered?.system === system}
        follow={(out) => out.copy(system.center).setY(system.center.y + system.sunRadius + 0.6)}
      />
    ));
  }

  const isNamed = (planet: PlanetPlacement) => {
    const status = healthById.get(planet.service.id)?.status;
    const troubled = status === "warning" || status === "critical";
    return troubled || planet === hovered?.planet || current.planets.length <= MAX_LABELLED_PLANETS;
  };
  return current.planets.filter(isNamed).map((planet) => (
    <ScreenLabel
      key={planet.service.id}
      text={planet.service.name}
      badge={badgeOf(healthById.get(planet.service.id)?.status)}
      pixels={22}
      strong={planet === hovered?.planet}
      follow={(out) => {
        planetPosition(current, planet, motionRef.current.orbitTime, out);
        out.y += radiusOf(planet.service.id) + 0.2;
      }}
    />
  ));
}
