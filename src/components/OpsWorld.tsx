"use client";

import { useCallback, useMemo, useReducer, useRef } from "react";
import { useGraphics } from "@/hooks/useGraphics";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { usePolling } from "@/hooks/usePolling";
import { fetchServicesHealth } from "@/lib/api";
import { worstStatus } from "@/lib/health";
import type { Tile } from "@/lib/pathfinding";
import { buildWorldLayout } from "@/lib/worldLayout";
import { CAMPUS, INITIAL_STATE, planWalkToPlace, planWalkToTile, worldReducer, type Place } from "@/lib/worldState";
import type { ProjectSummary } from "@/types/catalog";
import { GraphicsNotice } from "./hud/GraphicsNotice";
import { Hud } from "./hud/Hud";
import { Minimap } from "./hud/Minimap";
import { ViewSwitch } from "./hud/ViewSwitch";
import styles from "./OpsWorld.module.css";
import { ServiceScreen } from "./service/ServiceScreen";
import { WorldCanvas } from "./world/WorldCanvas";

const HEALTH_INTERVAL_MS = 10_000;

const toTile = ({ x, z }: Tile): Tile => ({ x: Math.round(x), z: Math.round(z) });

export function OpsWorld({ projects }: { projects: ProjectSummary[] }) {
  const layout = useMemo(() => buildWorldLayout(projects), [projects]);
  const [state, dispatch] = useReducer(worldReducer, INITIAL_STATE);
  const engineerPosition = useRef<Tile>(layout.spawn);
  const { data: health, error: healthError } = usePolling(fetchServicesHealth, HEALTH_INTERVAL_MS);
  const graphics = useGraphics();
  // On smaller displays the monitor would be too small to read.
  const monitorInWorld = useMediaQuery("(min-width: 1200px) and (min-height: 600px)");

  const healthById = useMemo(() => new Map(health?.services.map((s) => [s.serviceId, s])), [health]);
  const statusByProject = useMemo(
    () =>
      new Map(projects.map((p) => [p.id, worstStatus(p.services.flatMap((s) => healthById.get(s.id)?.status ?? []))])),
    [projects, healthById],
  );

  const goTo = useCallback(
    (place: Place) => {
      const action = planWalkToPlace(layout, toTile(engineerPosition.current), place);
      if (action) dispatch(action);
    },
    [layout],
  );
  const walkTo = useCallback(
    (tile: Tile) => {
      const action = planWalkToTile(layout, toTile(engineerPosition.current), tile);
      if (action) dispatch(action);
    },
    [layout],
  );
  const onArrive = useCallback((path: Tile[]) => dispatch({ type: "arrived", path }), []);

  const { place } = state;
  const service = projects.flatMap((p) => p.services).find((s) => s.id === place.serviceId);

  return (
    <main className={styles.root}>
      {(graphics === "gpu" || graphics === "software") && (
        <WorldCanvas
          layout={layout}
          state={state}
          healthById={healthById}
          engineerPosition={engineerPosition}
          lowPower={graphics === "software"}
          monitorInWorld={monitorInWorld}
          onGoTo={goTo}
          onWalkTo={walkTo}
          onArrive={onArrive}
        />
      )}
      <Hud
        projects={projects}
        state={state}
        healthById={healthById}
        statusByProject={statusByProject}
        healthError={healthError}
        onGoTo={goTo}
      />
      {!place.roomId && <ViewSwitch current="rooms" />}
      {graphics && <GraphicsNotice mode={graphics} />}
      {!service && (
        <Minimap
          layout={layout}
          statusByProject={statusByProject}
          currentRoomId={place.roomId}
          engineerPosition={engineerPosition}
          onSelect={(roomId) => goTo({ ...CAMPUS, roomId })}
        />
      )}
      {service && !monitorInWorld && (
        <div className={styles.sheet}>
          <ServiceScreen
            key={service.id}
            service={service}
            methodId={place.methodId}
            onSelectMethod={(methodId) => goTo({ ...place, methodId })}
            onClose={() => goTo({ ...CAMPUS, roomId: place.roomId })}
          />
        </div>
      )}
    </main>
  );
}
