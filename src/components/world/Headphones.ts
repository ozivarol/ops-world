import { CylinderGeometry, Mesh, MeshLambertMaterial, TorusGeometry } from "three";
import { merge, paint } from "./geometry";

/** Over-ear headphones, centred between the ears; units are metres on a 1.8 m person. */
export function createHeadphones(): Mesh {
  const cup = (side: number, color: string, radius: number, offset: number) =>
    paint(new CylinderGeometry(radius, radius, 0.045, 18), color)
      .rotateZ(Math.PI / 2)
      .translate(side * (0.128 + offset), 0, 0);
  const geometry = merge([
    paint(new TorusGeometry(0.15, 0.016, 8, 24, Math.PI), "#20283a"),
    ...[-1, 1].flatMap((side) => [cup(side, "#20283a", 0.062, 0), cup(side, "#39d0c3", 0.044, 0.026)]),
  ]);
  return new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
}
