import { useMemo, useState } from "react";
import { STATUS_UI, worstStatus } from "@/lib/health";
import type { Tile } from "@/lib/pathfinding";
import { DOOR_OFFSETS, ROOM_DEPTH, ROOM_WIDTH, type RoomPlacement } from "@/lib/worldLayout";
import { CAMPUS, type Place } from "@/lib/worldState";
import type { ServiceHealth } from "@/types/metrics";
import { FloorMaterial } from "./FloorMaterial";
import { HealthBubble } from "./HealthBubble";
import { FACE_CAMERA, isDrag, setCursor } from "./iso";
import { buildRoomGeometry } from "./roomGeometry";
import { TextPlane } from "./TextPlane";
import { createRoomFloorTexture } from "./textures";

interface RoomProps {
  room: RoomPlacement;
  /** Current place if the engineer is in this room, otherwise null. */
  place: Place | null;
  healthById: Map<string, ServiceHealth>;
  onGoTo: (place: Place) => void;
  onWalkTo: (tile: Tile) => void;
}

/** Floor, walls and labels of one project. Servers are drawn for all rooms at once. */
export function Room({ room, place, healthById, onGoTo, onWalkTo }: RoomProps) {
  const { project, origin, services } = room;
  const [hovered, setHovered] = useState(false);
  const floor = useMemo(() => createRoomFloorTexture(room), [room]);
  const structure = useMemo(() => buildRoomGeometry(room), [room]);

  const inside = place !== null;
  const roomPlace: Place = { ...CAMPUS, roomId: project.id };
  const status = worstStatus(services.flatMap(({ service }) => healthById.get(service.id)?.status ?? []));
  const local = (tile: Tile): [number, number, number] => [tile.x - origin.x, 0, tile.z - origin.z];

  const handleHover = (next: boolean) => {
    setHovered(next);
    setCursor(next && !inside);
  };

  return (
    <group position={[origin.x, 0, origin.z]}>
      <mesh
        position={[(ROOM_WIDTH - 1) / 2, 0.03, (ROOM_DEPTH - 1) / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
        receiveShadow
        onPointerOver={() => handleHover(true)}
        onPointerOut={() => handleHover(false)}
        onClick={(event) => {
          event.stopPropagation();
          if (isDrag(event)) return;
          if (inside) onWalkTo({ x: Math.round(event.point.x), z: Math.round(event.point.z) });
          else onGoTo(roomPlace);
        }}
      >
        <planeGeometry args={[ROOM_WIDTH, ROOM_DEPTH]} />
        <FloorMaterial map={floor} highlighted={hovered && !inside} />
      </mesh>
      <mesh geometry={structure} castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>

      {!inside && (
        <group
          position={[(DOOR_OFFSETS[0] + DOOR_OFFSETS[1]) / 2, 2.2, ROOM_DEPTH - 1]}
          rotation={FACE_CAMERA}
          onClick={(event) => {
            event.stopPropagation();
            if (!isDrag(event)) onGoTo(roomPlace);
          }}
          onPointerOver={() => handleHover(true)}
          onPointerOut={() => handleHover(false)}
        >
          <TextPlane
            text={project.name}
            height={1.2}
            background="#ffffff"
            badge={status ? { text: STATUS_UI[status].icon, color: STATUS_UI[status].color } : undefined}
          />
        </group>
      )}

      {services.map(({ service, rack }) => {
        const selected = place?.serviceId === service.id;
        const health = healthById.get(service.id);
        if (!inside) return null;
        return (
          <group key={service.id} position={local(rack)}>
            {selected ? (
              <HealthBubble name={service.name} health={health} />
            ) : (
              <group position={[0, 2.8, 0]} rotation={FACE_CAMERA}>
                <TextPlane
                  text={service.name}
                  height={0.42}
                  background="#ffffff"
                  badge={health && { text: STATUS_UI[health.status].icon, color: STATUS_UI[health.status].color }}
                />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}
