import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshStandardMaterial,
  type ColorRepresentation,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Vec3 = [number, number, number];

/**
 * Bakes a colour into the vertices so parts with different colours can share one draw call.
 * Takes ownership of `geometry`.
 */
export function paint(geometry: BufferGeometry, color: ColorRepresentation): BufferGeometry {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const result = new BufferGeometry();
  result.setAttribute("position", source.getAttribute("position"));
  result.setAttribute("normal", source.getAttribute("normal"));
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(source.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  result.setAttribute("color", new BufferAttribute(colors, 3));
  return result;
}

/** Below this the rounding is invisible, and a plain box has a ninth of the triangles. */
const MIN_VISIBLE_RADIUS = 0.04;

/** Box with softened edges, positioned by its centre. */
export function block(size: Vec3, position: Vec3, color: ColorRepresentation, radius = 0.05): BufferGeometry {
  const safeRadius = Math.min(radius, Math.min(...size) / 2.01);
  const box =
    safeRadius < MIN_VISIBLE_RADIUS ? new BoxGeometry(...size) : new RoundedBoxGeometry(...size, 1, safeRadius);
  return paint(box, color).translate(...position);
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/** Collapses a loaded model into one vertex-coloured geometry standing on y=0, scaled to `height`. */
export function flattenModel(model: Object3D, height: number): BufferGeometry {
  model.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const material: unknown = node.material;
    const color = material instanceof MeshStandardMaterial ? material.color : "#ffffff";
    const part: BufferGeometry = node.geometry.clone().applyMatrix4(node.matrixWorld);
    const faces = part.index ? part.toNonIndexed() : part;
    // Simplified models ship without normals; on separate faces this gives flat shading.
    if (!faces.hasAttribute("normal")) faces.computeVertexNormals();
    parts.push(paint(faces, color));
  });
  const geometry = merge(parts);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const scale = height / (max.y - min.y);
  return geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2).scale(scale, scale, scale);
}
