import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { STATUS_UI } from "@/lib/health";
import type { Tile } from "@/lib/pathfinding";
import {
  buildPlanetInterior,
  findInteriorPath,
  groundHeight,
  HOLOGRAM_SPOT,
  SPAWN,
  type PlanetInterior,
  type Station,
} from "@/lib/planetInterior";
import type { ServiceSummary } from "@/types/catalog";
import type { HealthSummary, ServiceHealth } from "@/types/metrics";
import { Engineer } from "../world/Engineer";
import { block, merge } from "../world/geometry";
import { HealthBubble } from "../world/HealthBubble";
import { InstancedModel } from "../world/InstancedModel";
import { setCursor } from "../world/iso";
import { ServerRacks } from "../world/ServerRacks";
import { TextPlane } from "../world/TextPlane";
import type { PanelSide } from "./cameraControls";
import { Hologram, HOLOGRAM_HEIGHT } from "./Hologram";
import { InteriorCamera, OVERVIEW_PITCH } from "./InteriorCamera";
import { InteriorShell } from "./InteriorShell";
import { createPadTexture } from "./interiorTextures";
import { ParkedShip } from "./ParkedShip";
import { PLANET_THEMES } from "./planetThemes";
import { ScreenLabel } from "./ScreenLabel";

/** World units per second. */
const RUN_SPEED = 20;
const RACK_HEIGHT = 2.4;
/** Servers stand on a small base, because the ground is curved. */
const BASE_HEIGHT = 0.22;

const heightAt = ({ x, z }: Tile) => groundHeight(Math.hypot(x, z));
const nameOf = ({ method }: Station) => `${method.verb} ${method.path}`;
const badgeOf = (health: HealthSummary | undefined) =>
  health && { text: STATUS_UI[health.status].icon, color: STATUS_UI[health.status].color };

interface PlanetInsideProps {
  service: ServiceSummary;
  kind: number;
  health: ServiceHealth | undefined;
  methodHealthById: Map<string, HealthSummary>;
  /** Method whose screen is open. */
  methodId: string | null;
  /** Method the developer is running to. */
  targetId: string | null;
  panel: PanelSide;
  lowPower: boolean;
  onSelectMethod: (methodId: string | null) => void;
  onReached: (methodId: string) => void;
  onLeave: () => void;
}

/** The inside of a planet: the hollow world of one service, with a server for each of its methods. */
export function PlanetInside(props: PlanetInsideProps) {
  const { service, kind, health, methodHealthById, methodId, targetId, panel, lowPower } = props;
  const { onSelectMethod, onReached, onLeave } = props;
  const theme = PLANET_THEMES[kind];
  const interior = useMemo(() => buildPlanetInterior(service), [service]);
  const racks = useMemo(
    () => interior.stations.map((station) => ({ ...station, id: station.method.id, y: station.y + BASE_HEIGHT })),
    [interior],
  );
  const base = useMemo(() => block([1.9, 1, 1.5], [0, -0.5, 0], theme.wall, 0.06), [theme]);
  // Name and base belong to the server as well.
  const hitShape = useMemo(
    () => merge([block([1.9, 2.7, 1.4], [0, 1.1, 0], "#fff", 0), block([2.4, 0.8, 0.4], [0, RACK_HEIGHT + 0.42, 0], "#fff", 0)]),
    [],
  );
  const pad = useMemo(() => createPadTexture(theme), [theme]);
  const position = useRef<Tile>(SPAWN);
  const headedFor = useRef<string | null>(null);
  const [path, setPath] = useState<Tile[]>([]);
  const [hovered, setHovered] = useState<Station | null>(null);

  // On an upright screen there is no room between hologram and servers; the bubble floats above them all.
  const portrait = useThree(({ size }) => size.height > size.width);
  const lastRow = interior.rows[interior.rows.length - 1];
  const overServers = groundHeight(lastRow) + RACK_HEIGHT + 1.4 + lastRow * Math.tan(OVERVIEW_PITCH);
  const bubbleAt = portrait ? overServers + HOLOGRAM_SPOT.z * Math.tan(OVERVIEW_PITCH) : HOLOGRAM_HEIGHT;

  const goalId = targetId ?? methodId;
  const goal = interior.stations.find((s) => s.method.id === goalId) ?? null;
  const open = interior.stations.find((s) => s.method.id === methodId) ?? null;

  useEffect(() => {
    const resources = [base, hitShape, pad];
    return () => resources.forEach((resource) => resource.dispose());
  }, [base, hitShape, pad]);
  // Leaving while something is hovered gives no pointer event.
  useEffect(() => () => setCursor(false), []);

  useFrame(() => {
    if (headedFor.current === goalId) return;
    headedFor.current = goalId;
    if (!goal) return;
    const next = findInteriorPath(interior, position.current, goal.stand) ?? [];
    setPath(next);
    if (next.length === 0) onReached(goal.method.id);
  });

  const walkTo = (point: Tile) => {
    const next = findInteriorPath(interior, position.current, point);
    if (!next) return;
    onSelectMethod(null);
    setPath(next);
  };

  return (
    <>
      <InteriorShell interior={interior} theme={theme} lowPower={lowPower} onWalkTo={walkTo} />
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[4.6, 64]} />
        <meshBasicMaterial map={pad} />
      </mesh>
      <Hologram name={service.name} kind={kind} theme={theme} health={health} bubbleAt={goal ? null : bubbleAt} />
      <ParkedShip pad={pad} color={theme.wall} onLeave={onLeave} />

      <InstancedModel geometry={base} placements={racks} raycast={() => null} />
      <ServerRacks
        racks={racks}
        healthById={methodHealthById}
        selectedId={goalId}
        hitShape={hitShape}
        onSelect={({ id }) => onSelectMethod(id)}
        onHover={setHovered}
      />
      <Signs interior={interior} healthById={methodHealthById} hiddenId={methodId} />
      {hovered && hovered.method.id !== methodId && (
        <ScreenLabel
          key={hovered.method.id}
          text={nameOf(hovered)}
          font="mono"
          pixels={28}
          strong
          badge={badgeOf(methodHealthById.get(hovered.method.id))}
          follow={(out) => out.set(hovered.x, hovered.y + RACK_HEIGHT, hovered.z)}
        />
      )}
      {open && (
        <group position={[open.x, open.y + BASE_HEIGHT, open.z]}>
          <HealthBubble name={nameOf(open)} health={methodHealthById.get(open.method.id)} y={RACK_HEIGHT + 0.1} />
        </group>
      )}

      <Engineer
        spawn={SPAWN}
        path={path}
        lookAt={goal}
        selectedMethodId={methodId}
        positionRef={position}
        speed={RUN_SPEED}
        heightAt={heightAt}
        onArrive={() => {
          if (targetId && headedFor.current === targetId) onReached(targetId);
        }}
      />
      <InteriorCamera interior={interior} station={goal} panel={panel} />
    </>
  );
}

interface SignsProps {
  interior: PlanetInterior;
  healthById: Map<string, HealthSummary>;
  hiddenId: string | null;
}

/** The method name over each server. */
function Signs({ interior, healthById, hiddenId }: SignsProps) {
  return interior.stations
    .filter(({ method }) => method.id !== hiddenId)
    .map((station) => {
      const health = healthById.get(station.method.id);
      return (
        <group
          key={station.method.id}
          position={[station.x, station.y + BASE_HEIGHT + RACK_HEIGHT + 0.42, station.z]}
          rotation={[0, station.rotation, 0]}
        >
          <TextPlane
            caption={station.method.verb}
            text={station.method.path}
            font="mono"
            height={0.74}
            width={2.4}
            background="#ffffff"
            badge={health?.status === "healthy" ? undefined : badgeOf(health)}
          />
        </group>
      );
    });
}
