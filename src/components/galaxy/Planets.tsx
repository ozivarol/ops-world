import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import {
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  Line3,
  MathUtils,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type InstancedMesh,
} from "three";
import { PLANET_KINDS, planetPosition, type GalaxyLayout } from "@/lib/galaxyLayout";
import { STATUS_UI } from "@/lib/health";
import { seeded } from "@/lib/seeded";
import type { ServiceHealth } from "@/types/metrics";
import { prefersReducedMotion, type GalaxyMotion } from "./motion";
import { planetAtlas } from "./spaceTextures";

const VERTEX = /* glsl */ `
  attribute float aKind;
  attribute vec3 aSun;
  attribute vec3 aTint;
  attribute vec4 aGlow;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vLight;
  varying vec3 vView;
  varying vec3 vTint;
  varying vec4 vGlow;

  void main() {
    mat4 toWorld = modelMatrix * instanceMatrix;
    vec4 world = toWorld * vec4(position, 1.0);
    vNormalW = mat3(toWorld) * normal;
    vLight = aSun - world.xyz;
    vView = cameraPosition - world.xyz;
    vTint = aTint;
    vGlow = aGlow;
    // The canvas is drawn top-down, so the first surface is at the top of the texture.
    vUv = vec2(uv.x - uTime * 0.012, 1.0 - (aKind + 1.0 - mix(0.015, 0.985, uv.y)) / ${PLANET_KINDS}.0);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vLight;
  varying vec3 vView;
  varying vec3 vTint;
  varying vec4 vGlow;

  void main() {
    vec3 normal = normalize(vNormalW);
    float light = smoothstep(-0.25, 0.85, dot(normal, normalize(vLight)));
    float rim = pow(1.0 - max(dot(normal, normalize(vView)), 0.0), 2.4);
    vec3 surface = texture2D(uAtlas, vUv).rgb * vTint;
    // Cool ambient keeps the night side readable.
    vec3 color = surface * (vec3(0.17, 0.19, 0.3) + vec3(1.08, 1.03, 0.95) * light);
    float alarm = vGlow.a * (0.75 + 0.25 * sin(uTime * 4.0));
    color = mix(color, vGlow.rgb, alarm * 0.28);
    color += vGlow.rgb * rim * mix(0.25 + 0.55 * light, 1.5, alarm);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const ATMOSPHERE = new Color("#8fc4ff");
const RING_COLORS = ["#e9cfae", "#b9c8ee", "#d9b6cc"];
const RING_TILT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0.35).normalize(), -Math.PI / 2 + 0.35);
const UPRIGHT = new Quaternion();
const matrix = new Matrix4();
const position = new Vector3();
const scale = new Vector3();
const closest = new Vector3();
const sight = new Line3();
const SIGHT_CLEARANCE = 2.2;

interface PlanetsProps {
  layout: GalaxyLayout;
  healthById: Map<string, ServiceHealth>;
  radiusOf: (serviceId: string) => number;
  motionRef: RefObject<GalaxyMotion>;
  /** Planet being visited or flown to. All hold still then, so it does not run away. */
  visitedId: string | null;
  /** Hold still under the pointer, otherwise a planet slips away before the click. */
  held: boolean;
  lowPower: boolean;
}

/** Every service of every project, in two draw calls (spheres and rings). */
export function Planets({ layout, healthById, radiusOf, motionRef, visitedId, held, lowPower }: PlanetsProps) {
  const spheres = useRef<InstancedMesh>(null);
  const rings = useRef<InstancedMesh>(null);
  const orbitSpeed = useRef(1);
  const entries = useMemo(
    () => layout.systems.flatMap((system) => system.planets.map((planet) => ({ system, planet }))),
    [layout],
  );
  const ringed = useMemo(() => entries.filter(({ planet }) => planet.hasRing), [entries]);

  const geometry = useMemo(() => {
    const sphere = lowPower ? new SphereGeometry(1, 18, 12) : new SphereGeometry(1, 40, 24);
    const suns = entries.flatMap(({ system: { center } }) => [center.x, center.y, center.z]);
    const tints = entries.flatMap(({ planet }) => {
      const shade = 0.86 + seeded(`${planet.service.id}:shade`) * 0.24;
      const warmth = (seeded(`${planet.service.id}:warmth`) - 0.5) * 0.16;
      return [shade + warmth, shade, shade - warmth];
    });
    const attribute = (values: number[], size: number) => new InstancedBufferAttribute(new Float32Array(values), size);
    sphere.setAttribute("aSun", attribute(suns, 3));
    sphere.setAttribute("aTint", attribute(tints, 3));
    sphere.setAttribute("aKind", attribute(entries.map(({ planet }) => planet.kind), 1));
    sphere.setAttribute("aGlow", attribute(entries.flatMap(() => [...ATMOSPHERE.toArray(), 0]), 4));
    return sphere;
  }, [entries, lowPower]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uAtlas: { value: planetAtlas() }, uTime: { value: 0 } },
      }),
    [],
  );

  useLayoutEffect(() => {
    ringed.forEach((_, i) => rings.current?.setColorAt(i, new Color(RING_COLORS[i % RING_COLORS.length])));
  }, [ringed]);

  // Healthy planets keep a calm blue atmosphere; trouble takes the colour over.
  useLayoutEffect(() => {
    const glow = spheres.current?.geometry.getAttribute("aGlow");
    if (!glow) return;
    entries.forEach(({ planet }, i) => {
      const status = healthById.get(planet.service.id)?.status;
      const troubled = status === "warning" || status === "critical";
      const color = troubled ? new Color(STATUS_UI[status].color) : ATMOSPHERE;
      glow.setXYZW(i, color.r, color.g, color.b, status === "critical" ? 1 : troubled ? 0.6 : 0);
    });
    glow.needsUpdate = true;
  }, [entries, healthById]);

  useFrame(({ camera }, rawDelta) => {
    if (!spheres.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const still = prefersReducedMotion();
    orbitSpeed.current += ((visitedId || held || still ? 0 : 1) - orbitSpeed.current) * Math.min(1, delta * 6);
    motionRef.current.orbitTime += delta * orbitSpeed.current;
    if (!still && spheres.current.material instanceof ShaderMaterial) {
      spheres.current.material.uniforms.uTime.value += delta;
    }

    const visited = entries.find(({ planet }) => planet.service.id === visitedId);
    if (visited) {
      planetPosition(visited.system, visited.planet, motionRef.current.orbitTime, sight.start);
      sight.end.copy(camera.position);
    }

    let ring = 0;
    for (let i = 0; i < entries.length; i++) {
      const { system, planet } = entries[i];
      const { id } = planet.service;
      planetPosition(system, planet, motionRef.current.orbitTime, position);
      // Neighbours in the way of the ship shrink away.
      const inTheWay =
        visited?.system === system &&
        visited.planet !== planet &&
        sight.closestPointToPoint(position, true, closest).distanceTo(position) < SIGHT_CLEARANCE;
      const shown = MathUtils.damp(motionRef.current.presence.get(id) ?? 1, inTheWay ? 0 : 1, 9, delta);
      motionRef.current.presence.set(id, shown);
      const radius = radiusOf(id) * shown;
      spheres.current.setMatrixAt(i, matrix.compose(position, UPRIGHT, scale.setScalar(radius)));
      if (planet.hasRing && rings.current) {
        rings.current.setMatrixAt(ring, matrix.compose(position, RING_TILT, scale.setScalar(radius)));
        ring += 1;
      }
    }
    spheres.current.instanceMatrix.needsUpdate = true;
    if (rings.current) rings.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={spheres} args={[geometry, material, entries.length]} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={rings} args={[undefined, undefined, ringed.length]} frustumCulled={false} raycast={() => null}>
        <ringGeometry args={[1.35, 1.85, lowPower ? 24 : 64]} />
        <meshBasicMaterial transparent opacity={0.6} side={DoubleSide} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
