import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo, useState, type RefObject } from "react";
import { MathUtils } from "three";
import type { Tile } from "@/lib/pathfinding";
import type { WorldLayout } from "@/lib/worldLayout";
import { CAMPUS, type Place, type WorldState } from "@/lib/worldState";
import type { ServiceHealth } from "@/types/metrics";
import { CameraRig } from "./CameraRig";
import { Engineer } from "./Engineer";
import { FloorMaterial } from "./FloorMaterial";
import { Furniture, Greenery } from "./Furniture";
import { isDrag } from "./iso";
import { Room } from "./Room";
import { ServerRacks } from "./ServerRacks";
import { ServiceMonitor } from "./ServiceMonitor";
import { StaticShadows, Sun } from "./Sun";
import { createPlazaTexture } from "./textures";

interface WorldCanvasProps {
  layout: WorldLayout;
  state: WorldState;
  healthById: Map<string, ServiceHealth>;
  engineerPosition: RefObject<Tile>;
  /** No graphics card available: drop shadows, antialiasing and resolution. */
  lowPower: boolean;
  /** Show the service screen on a monitor in the world instead of a sheet over the page. */
  monitorInWorld: boolean;
  onGoTo: (place: Place) => void;
  onWalkTo: (tile: Tile) => void;
  onArrive: (path: Tile[]) => void;
}

/** Drawn top to bottom (renderOrder), so covered ground is skipped instead of painted over. */
function Ground({ layout, onWalkTo }: Pick<WorldCanvasProps, "layout" | "onWalkTo">) {
  const { width, depth } = layout;
  const plaza = useMemo(() => createPlazaTexture(width, depth), [width, depth]);
  const centerX = (width - 1) / 2;
  const centerZ = (depth - 1) / 2;
  return (
    <>
      <mesh position={[centerX, -0.2, centerZ]} renderOrder={3} receiveShadow>
        <boxGeometry args={[width + 5, 0.36, depth + 5]} />
        <meshLambertMaterial color="#93cb6c" />
      </mesh>
      <mesh position={[centerX, -0.88, centerZ]} renderOrder={4}>
        <boxGeometry args={[width + 4.6, 1, depth + 4.6]} />
        <meshLambertMaterial color="#a97c58" />
      </mesh>
      <mesh
        position={[centerX, 0, centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
        receiveShadow
        onClick={(event) => !isDrag(event) && onWalkTo({ x: Math.round(event.point.x), z: Math.round(event.point.z) })}
      >
        <planeGeometry args={[width, depth]} />
        <FloorMaterial map={plaza} />
      </mesh>
    </>
  );
}

export function WorldCanvas(props: WorldCanvasProps) {
  const { layout, state, healthById, engineerPosition, lowPower, monitorInWorld, onGoTo, onWalkTo, onArrive } = props;
  const { place, path } = state;
  const maxDpr = lowPower ? 0.6 : Math.min(window.devicePixelRatio, 2);
  const minDpr = lowPower ? 0.4 : Math.min(maxDpr, 1);
  const [quality, setQuality] = useState(1);

  const racks = useMemo(
    () => layout.rooms.flatMap((room) => room.services.map(({ service, rack }) => ({ ...rack, id: service.id, service, room }))),
    [layout],
  );
  const selected = racks.find(({ id }) => id === place.serviceId);

  return (
    <Canvas
      orthographic
      flat
      shadows={lowPower ? false : "percentage"}
      dpr={MathUtils.lerp(minDpr, maxDpr, quality)}
      gl={{ antialias: !lowPower, powerPreference: "high-performance" }}
      camera={{ position: [60, 57, 60], zoom: 20, near: 0.1, far: 320 }}
    >
      {/* Trade resolution for frame rate when the device cannot keep up */}
      <PerformanceMonitor flipflops={3} factor={1} step={0.25} onChange={({ factor }) => setQuality(factor)} />
      <hemisphereLight args={["#ffffff", "#b9b3d6", 1.9]} />
      <Sun layout={layout} />
      <Ground layout={layout} onWalkTo={onWalkTo} />
      <Greenery layout={layout} />

      {layout.rooms.map((room) => (
        <Room
          key={room.project.id}
          room={room}
          place={place.roomId === room.project.id ? place : null}
          healthById={healthById}
          onGoTo={onGoTo}
          onWalkTo={onWalkTo}
        />
      ))}
      <ServerRacks
        racks={racks}
        healthById={healthById}
        selectedId={place.serviceId}
        onSelect={({ id, room }) => {
          const roomId = room.project.id;
          onGoTo({ ...CAMPUS, roomId, serviceId: place.roomId === roomId ? id : null });
        }}
      />
      {selected && monitorInWorld && (
        <ServiceMonitor
          key={selected.service.id}
          rack={selected}
          service={selected.service}
          methodId={place.methodId}
          onSelectMethod={(methodId) => onGoTo({ ...place, methodId })}
          onClose={() => onGoTo({ ...CAMPUS, roomId: place.roomId })}
        />
      )}

      <Suspense fallback={null}>
        <Furniture rooms={layout.rooms} />
        <StaticShadows />
      </Suspense>
      <Suspense fallback={null}>
        <Engineer
          spawn={layout.spawn}
          path={path}
          lookAt={selected ?? null}
          selectedMethodId={place.methodId}
          positionRef={engineerPosition}
          onArrive={onArrive}
        />
      </Suspense>
      <CameraRig layout={layout} state={state} monitorInWorld={monitorInWorld} engineerPosition={engineerPosition} />
    </Canvas>
  );
}
