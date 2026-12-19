import { useEffect, useRef, type RefObject } from "react";
import { STATUS_UI } from "@/lib/health";
import type { Tile } from "@/lib/pathfinding";
import { ROOM_DEPTH, ROOM_WIDTH, type WorldLayout } from "@/lib/worldLayout";
import type { HealthStatus } from "@/types/metrics";
import styles from "./Minimap.module.css";

interface MinimapProps {
  layout: WorldLayout;
  statusByProject: Map<string, HealthStatus | null>;
  currentRoomId: string | null;
  engineerPosition: RefObject<Tile>;
  onSelect: (projectId: string) => void;
}

/** Same tilt as the world camera, so directions on the map match the screen. */
const toMap = (x: number, z: number): [number, number] => [(x - z) * 0.707, (x + z) * 0.394];

function polygon(x: number, z: number, width: number, depth: number): string {
  const corners = [[x, z], [x + width, z], [x + width, z + depth], [x, z + depth]];
  return corners.map(([cx, cz]) => toMap(cx, cz).map((v) => v.toFixed(1)).join(",")).join(" ");
}

/** Overview of all rooms. The dock offers the same rooms to keyboard and screen reader users. */
export function Minimap({ layout, statusByProject, currentRoomId, engineerPosition, onSelect }: MinimapProps) {
  const marker = useRef<SVGCircleElement>(null);

  useEffect(() => {
    let frame = requestAnimationFrame(function update() {
      const [x, y] = toMap(engineerPosition.current.x, engineerPosition.current.z);
      marker.current?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      frame = requestAnimationFrame(update);
    });
    return () => cancelAnimationFrame(frame);
  }, [engineerPosition]);

  const left = toMap(0, layout.depth)[0];
  const right = toMap(layout.width, 0)[0];
  const bottom = toMap(layout.width, layout.depth)[1];

  return (
    <div className={styles.map} aria-hidden>
      <svg viewBox={`${left - 2} -2 ${right - left + 4} ${bottom + 4}`}>
        <polygon className={styles.ground} points={polygon(0, 0, layout.width, layout.depth)} />
        {layout.rooms.map(({ project, origin }) => {
          const status = statusByProject.get(project.id);
          const trouble = status && status !== "healthy" ? STATUS_UI[status] : null;
          const [x, y] = toMap(origin.x + ROOM_WIDTH / 2, origin.z + ROOM_DEPTH / 2);
          return (
            <g key={project.id} className={styles.room} onClick={() => onSelect(project.id)}>
              <title>{status ? `${project.name}, ${STATUS_UI[status].label}` : project.name}</title>
              <polygon
                points={polygon(origin.x, origin.z, ROOM_WIDTH, ROOM_DEPTH)}
                data-current={project.id === currentRoomId ? "" : undefined}
                style={{ fill: trouble?.color }}
              />
              {trouble && (
                <text x={x} y={y} dy="0.36em" textAnchor="middle">
                  {trouble.icon}
                </text>
              )}
            </g>
          );
        })}
        <circle ref={marker} className={styles.marker} r={2.4} />
      </svg>
    </div>
  );
}
