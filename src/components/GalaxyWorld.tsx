"use client";

import { useCallback, useMemo, useReducer } from "react";
import { useGraphics } from "@/hooks/useGraphics";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useMethodsHealth } from "@/hooks/useMethodsHealth";
import { usePolling } from "@/hooks/usePolling";
import { fetchServicesHealth } from "@/lib/api";
import { buildGalaxyLayout } from "@/lib/galaxyLayout";
import { galaxyReducer, INITIAL_GALAXY_STATE } from "@/lib/galaxyState";
import { worstStatus } from "@/lib/health";
import type { Place } from "@/lib/worldState";
import type { ProjectSummary } from "@/types/catalog";
import { GalaxyCanvas } from "./galaxy/GalaxyCanvas";
import styles from "./GalaxyWorld.module.css";
import { GraphicsNotice } from "./hud/GraphicsNotice";
import { Hud } from "./hud/Hud";
import { ViewSwitch } from "./hud/ViewSwitch";
import { ServiceScreen } from "./service/ServiceScreen";

const HEALTH_INTERVAL_MS = 10_000;

export function GalaxyWorld({ projects }: { projects: ProjectSummary[] }) {
  const layout = useMemo(() => buildGalaxyLayout(projects), [projects]);
  const [state, dispatch] = useReducer(galaxyReducer, INITIAL_GALAXY_STATE);
  const { data: health, error: healthError } = usePolling(fetchServicesHealth, HEALTH_INTERVAL_MS);
  const graphics = useGraphics();
  const wide = useMediaQuery("(min-width: 1200px) and (min-height: 600px)");

  const healthById = useMemo(() => new Map(health?.services.map((s) => [s.serviceId, s])), [health]);
  const statusByProject = useMemo(
    () =>
      new Map(projects.map((p) => [p.id, worstStatus(p.services.flatMap((s) => healthById.get(s.id)?.status ?? []))])),
    [projects, healthById],
  );

  const goTo = useCallback((to: Place) => dispatch({ type: "go", to }), []);
  const onArrive = useCallback((target: Place) => dispatch({ type: "arrived", target }), []);

  const { place } = state;
  // Loaded during the flight already, so the servers know their colour on arrival.
  const methodHealthById = useMethodsHealth(state.target?.serviceId ?? place.serviceId);
  const service = projects.flatMap((p) => p.services).find((s) => s.id === place.serviceId);

  return (
    <main className={styles.root}>
      {(graphics === "gpu" || graphics === "software") && (
        <GalaxyCanvas
          layout={layout}
          state={state}
          healthById={healthById}
          statusByProject={statusByProject}
          methodHealthById={methodHealthById}
          lowPower={graphics === "software"}
          panel={wide ? "side" : "sheet"}
          onGoTo={goTo}
          onArrive={onArrive}
        />
      )}
      <Hud
        projects={projects}
        state={state}
        healthById={healthById}
        statusByProject={statusByProject}
        healthError={healthError}
        homeLabel="Galaksi"
        projectHint="İçine girmek için bir gezegene tıkla"
        methodHealthById={methodHealthById}
        onGoTo={goTo}
      />
      {!place.roomId && !state.target && <ViewSwitch current="galaxy" />}
      {graphics && <GraphicsNotice mode={graphics} />}
      {service && place.methodId && (
        <div className={wide ? styles.panel : styles.sheet}>
          <ServiceScreen
            key={service.id}
            service={service}
            methodId={place.methodId}
            onSelectMethod={(methodId) => goTo({ ...place, methodId })}
            onClose={() => goTo({ ...place, methodId: null })}
          />
        </div>
      )}
    </main>
  );
}
