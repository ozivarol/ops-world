import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  AdditiveBlending,
  MathUtils,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Group,
} from "three";
import { easeFlight, flightSeconds, parkingSpot } from "@/lib/galaxyFlight";
import { planetPosition, type GalaxyLayout } from "@/lib/galaxyLayout";
import type { Place } from "@/lib/worldState";
import { prefersReducedMotion, type GalaxyMotion } from "./motion";
import { fitShip, SHIP_MODEL } from "./shipModel";
import { createGlowTexture } from "./spaceTextures";

const SHIP_LENGTH = 1.1;
const UP = new Vector3(0, 1, 0);

interface ShipProps {
  layout: GalaxyLayout;
  target: Place | null;
  radiusOf: (serviceId: string) => number;
  motionRef: RefObject<GalaxyMotion>;
  onArrive: (target: Place) => void;
}

export function Ship({ layout, target, radiusOf, motionRef, onArrive }: ShipProps) {
  const { scene } = useGLTF(SHIP_MODEL, false, false);
  const root = useRef<Group>(null);
  const flame = useRef<Group>(null);
  const glow = useMemo(() => createGlowTexture(0.2), []);
  const home = useMemo(() => new Vector3(0, 5, layout.extent.z * 0.55), [layout]);
  const flight = useRef({
    target: null as Place | null,
    flying: false,
    parkedAt: null as Place | null,
    elapsed: 0,
    seconds: 1,
    from: new Vector3(),
    to: new Vector3(),
    previous: home.clone(),
    heading: new Quaternion(),
  });

  const fit = useMemo(() => fitShip(scene, SHIP_LENGTH), [scene]);

  useEffect(() => {
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const material: unknown = node.material;
      if (material instanceof MeshStandardMaterial) node.material = new MeshLambertMaterial({ map: material.map });
    });
  }, [scene]);

  useFrame(({ camera, clock }, rawDelta) => {
    if (!root.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const f = flight.current;
    const ship = motionRef.current.ship;

    /** A flight to a planet ends inside it; afterwards the ship waits beside it. */
    const destination = (place: Place, out: Vector3, arriving: boolean) => {
      const system = layout.systems.find((s) => s.project.id === place.roomId);
      if (!system) return out.copy(home);
      const planet = system.planets.find((p) => p.service.id === place.serviceId);
      if (planet && arriving) return planetPosition(system, planet, motionRef.current.orbitTime, out);
      return parkingSpot(system, planet, planet ? radiusOf(planet.service.id) : 0, motionRef.current.orbitTime, out);
    };

    // A flight whose target was dropped (the user zoomed out) still finishes.
    if (target && target !== f.target) {
      f.target = target;
      f.flying = true;
      f.from.copy(ship);
      f.elapsed = 0;
      f.seconds = flightSeconds(ship.distanceTo(destination(target, f.to, true)));
    }

    let thrust = 0;
    if (f.target && f.flying) {
      f.elapsed += delta;
      const t = Math.min(1, f.elapsed / f.seconds);
      destination(f.target, f.to, true);
      ship.lerpVectors(f.from, f.to, easeFlight(t));
      ship.y += Math.sin(Math.PI * easeFlight(t)) * Math.min(9, f.from.distanceTo(f.to) * 0.12);
      thrust = Math.sin(Math.PI * t);
      motionRef.current.progress = t;
      if (t === 1) {
        f.flying = false;
        f.parkedAt = f.target;
        onArrive(f.target);
      }
    } else if (f.parkedAt) {
      destination(f.parkedAt, ship, false);
    } else {
      ship.copy(home);
    }
    motionRef.current.thrust = MathUtils.damp(motionRef.current.thrust, thrust, 12, delta);

    // Face the way it moves; level out when parked.
    const moved = new Vector3().subVectors(ship, f.previous);
    if (moved.lengthSq() > 1e-5 && thrust > 0.05) {
      f.heading.setFromRotationMatrix(new Matrix4().lookAt(moved, new Vector3(), UP));
    }
    f.previous.copy(ship);
    root.current.quaternion.slerp(f.heading, 1 - Math.exp(-9 * delta));

    const hover = prefersReducedMotion() ? 0 : Math.sin(clock.elapsedTime * 1.6) * 0.05;
    root.current.position.set(ship.x, ship.y + hover, ship.z);
    // From far away the real size would be a speck; diving into a planet it gets smaller than the planet.
    const diving = f.flying && f.target?.serviceId ? MathUtils.smoothstep(motionRef.current.progress, 0.6, 0.95) : 0;
    root.current.scale.setScalar(Math.max(1, camera.position.distanceTo(ship) * 0.034) * (1 - diving * 0.9));

    if (flame.current) {
      const burn = 0.15 + motionRef.current.thrust * (1.1 + Math.sin(clock.elapsedTime * 50) * 0.12);
      flame.current.scale.set(0.6 + burn * 0.5, 0.6 + burn * 0.5, burn);
    }
  });

  return (
    <group ref={root}>
      <group position={fit.offset} scale={fit.scale}>
        <primitive object={scene} />
      </group>
      <group ref={flame} position={[0, 0, -SHIP_LENGTH * 0.36]}>
        <mesh position={[0, 0, -1]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.17, 2, 12, 1, true]} />
          <meshBasicMaterial color="#59c8ff" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0, -0.65]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.1, 1.3, 12, 1, true]} />
          <meshBasicMaterial color="#e8fbff" transparent opacity={0.8} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
      <sprite scale={1.1} position={[0, 0, -SHIP_LENGTH * 0.42]}>
        <spriteMaterial map={glow} color="#6fd0ff" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
}

useGLTF.preload(SHIP_MODEL, false, false);
