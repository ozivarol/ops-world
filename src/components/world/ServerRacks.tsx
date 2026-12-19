import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Color, Object3D, PlaneGeometry, type BufferGeometry, type InstancedMesh } from "three";
import { STATUS_UI } from "@/lib/health";
import type { HealthStatus, HealthSummary } from "@/types/metrics";
import { block, merge } from "./geometry";
import { InstancedModel, type Placement } from "./InstancedModel";
import { isDrag, setCursor } from "./iso";
import { createRackFrontTexture } from "./textures";

const UNITS = 6;
const LEDS_PER_RACK = UNITS * 2;
const LED_INTERVAL = 0.1;
/** LEDs blink faster as things get worse. */
const BLINK_SPEED: Record<HealthStatus, number> = { healthy: 2, warning: 5, critical: 10 };

/** A server: a service in the rooms, a method inside a planet. */
export interface Rack extends Placement {
  id: string;
}

interface ServerRacksProps<T extends Rack> {
  racks: T[];
  healthById: Map<string, HealthSummary>;
  selectedId: string | null;
  /** What can be clicked per server, when that is more than its body. */
  hitShape?: BufferGeometry;
  onSelect: (rack: T) => void;
  onHover?: (rack: T | null) => void;
}

function buildRackGeometry() {
  const parts = [
    block([1.4, 2.2, 0.95], [0, 1.18, 0], "#2c3850", 0.06),
    block([1.48, 0.12, 1.03], [0, 2.3, 0], "#46587c", 0.05),
    block([0.5, 0.05, 0.5], [0, 2.37, -0.1], "#2c3850", 0.02),
    block([0.07, 2.1, 0.06], [-0.66, 1.17, 0.48], "#5f6f90", 0.02),
    block([0.07, 2.1, 0.06], [0.66, 1.17, 0.48], "#5f6f90", 0.02),
  ];
  for (const x of [-0.55, 0.55]) {
    for (const z of [-0.33, 0.33]) parts.push(block([0.16, 0.1, 0.16], [x, 0.05, z], "#161d2b", 0.02));
  }
  // Side ventilation
  for (let i = 0; i < 7; i++) parts.push(block([0.03, 0.05, 0.6], [0.7, 0.7 + i * 0.17, 0], "#1d2536", 0.01));
  return merge(parts);
}

/** Every server in the world: three draw calls for bodies, fronts and LEDs. */
export function ServerRacks<T extends Rack>(props: ServerRacksProps<T>) {
  const { racks, healthById, selectedId, hitShape, onSelect, onHover } = props;
  const [hovered, setHovered] = useState<number | null>(null);
  const bodies = useRef<InstancedMesh>(null);
  const leds = useRef<InstancedMesh>(null);
  const ledTimer = useRef(0);

  const body = useMemo(() => buildRackGeometry(), []);
  const front = useMemo(() => new PlaneGeometry(1.26, 2.07).translate(0, 1.17, 0.482), []);
  const ledShape = useMemo(() => new PlaneGeometry(0.1, 0.12), []);
  const frontTexture = useMemo(() => createRackFrontTexture(UNITS), []);

  useLayoutEffect(() => {
    if (!leds.current) return;
    const rack = new Object3D();
    const led = new Object3D();
    rack.add(led);
    racks.forEach(({ x, y = 0, z, rotation = 0 }, r) => {
      rack.position.set(x, y, z);
      rack.rotation.y = rotation;
      for (let i = 0; i < LEDS_PER_RACK; i++) {
        led.position.set(0.33 + (i % 2) * 0.15, 0.135 + (2.07 / UNITS) * (Math.floor(i / 2) + 0.5), 0.488);
        rack.updateMatrixWorld();
        leds.current!.setMatrixAt(r * LEDS_PER_RACK + i, led.matrixWorld);
      }
    });
    leds.current.instanceMatrix.needsUpdate = true;
    leds.current.computeBoundingSphere();
  }, [racks]);

  useEffect(() => {
    if (!bodies.current) return;
    const color = new Color();
    racks.forEach(({ id }, i) => {
      const active = i === hovered || id === selectedId;
      bodies.current!.setColorAt(i, color.setScalar(active ? 1.9 : 1));
    });
    bodies.current.instanceColor!.needsUpdate = true;
  }, [racks, hovered, selectedId]);

  useFrame(({ clock }, delta) => {
    ledTimer.current += delta;
    if (!leds.current || (leds.current.instanceColor && ledTimer.current < LED_INTERVAL)) return;
    ledTimer.current = 0;
    const color = new Color();
    racks.forEach(({ id }, r) => {
      const status = healthById.get(id)?.status;
      for (let i = 0; i < LEDS_PER_RACK; i++) {
        const lit = !status || Math.sin(clock.elapsedTime * BLINK_SPEED[status] + r * 2.3 + i * 1.9) > -0.5;
        color.set(status ? STATUS_UI[status].color : "#7b879c").multiplyScalar(lit ? 1.25 : 0.25);
        leds.current!.setColorAt(r * LEDS_PER_RACK + i, color);
      }
    });
    leds.current.instanceColor!.needsUpdate = true;
  });

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (event.instanceId === undefined || event.instanceId === hovered) return;
    setHovered(event.instanceId);
    onHover?.(racks[event.instanceId]);
    setCursor(true);
  };

  const handlers = {
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      if (event.instanceId !== undefined && !isDrag(event)) onSelect(racks[event.instanceId]);
    },
    onPointerMove: handleOver,
    onPointerOut: () => {
      setHovered(null);
      onHover?.(null);
      setCursor(false);
    },
  };

  return (
    <>
      <InstancedModel
        meshRef={bodies}
        geometry={body}
        placements={racks}
        castShadow
        receiveShadow
        {...(hitShape ? {} : handlers)}
      />
      {hitShape && <InstancedModel geometry={hitShape} placements={racks} visible={false} {...handlers} />}
      <InstancedModel geometry={front} placements={racks}>
        <meshBasicMaterial map={frontTexture} />
      </InstancedModel>
      <instancedMesh ref={leds} args={[ledShape, undefined, racks.length * LEDS_PER_RACK]}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </>
  );
}
