import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { Color, MathUtils, ShaderMaterial, type Mesh } from "three";
import type { GalaxyMotion } from "./motion";

const VERTEX = /* glsl */ `
  varying vec2 vPoint;
  void main() {
    vPoint = position.xy;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Clouds that close from the edges and open from the middle. */
const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAmount;
  uniform float uTime;
  varying vec2 vPoint;
  void main() {
    float angle = atan(vPoint.y, vPoint.x);
    float distance = length(vPoint);
    // Fades out towards the middle, where all angles meet.
    float puffs = (sin(angle * 7.0 + uTime) * 0.06 + sin(angle * 13.0 - uTime * 1.7) * 0.04) * smoothstep(0.1, 0.9, distance);
    float edge = 1.6 * (1.0 - uAmount);
    float alpha = smoothstep(edge - 0.25, edge + 0.35, distance + puffs + 0.25 * step(0.999, uAmount));
    gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.35 + puffs), max(alpha, smoothstep(0.75, 1.0, uAmount)));
    #include <colorspace_fragment>
  }
`;

interface VeilProps {
  /** Colour of the planet being entered or left; null when there is none. */
  color: string | null;
  inside: boolean;
  /** The ship is on its way into a planet. */
  entering: boolean;
  motionRef: RefObject<GalaxyMotion>;
}

/** Clouds over the whole picture, hiding the switch between space and the inside of a planet. */
export function Veil({ color, inside, entering, motionRef }: VeilProps) {
  const mesh = useRef<Mesh>(null);
  const state = useRef({ amount: 0, inside });

  useFrame((_, rawDelta) => {
    const material = mesh.current?.material;
    if (!mesh.current || !(material instanceof ShaderMaterial)) return;
    const delta = Math.min(rawDelta, 0.05);
    const s = state.current;
    if (s.inside !== inside) {
      s.inside = inside;
      s.amount = 1;
    } else if (entering) {
      s.amount = MathUtils.smoothstep(motionRef.current.progress, 0.66, 0.96);
    } else {
      s.amount = Math.max(0, s.amount - delta * 2.4);
    }
    mesh.current.visible = s.amount > 0;
    material.uniforms.uAmount.value = s.amount;
    material.uniforms.uTime.value += delta * 3;
    if (color) material.uniforms.uColor.value.set(color);
  });

  return (
    <mesh ref={mesh} visible={false} frustumCulled={false} renderOrder={100} raycast={() => null}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        uniforms={UNIFORMS}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

const UNIFORMS = { uColor: { value: new Color() }, uAmount: { value: 0 }, uTime: { value: 0 } };
