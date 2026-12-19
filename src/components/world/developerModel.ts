import {
  AnimationMixer,
  LoopOnce,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Vector3,
  type AnimationClip,
  type Object3D,
} from "three";
import { createHeadphones } from "./Headphones";

export const DEVELOPER_MODEL = "/models/developer.glb";
/** Ground speed at which the run animation looks natural. */
const RUN_STRIDE_SPEED = 8;
const FADE_SECONDS = 0.12;
/** From the base of the head to between the ears. */
const EAR_OFFSET = new Vector3(0, 0.13, 0.02);

/** Brighter than the original, so the developer stands out from far away. */
const OUTFIT: Record<string, string> = {
  Purple: "#6b4be0",
  LightBlue: "#2f4a7a",
  Hair: "#4a2c1c",
  Skin: "#f0b78c",
};

/** The model ships with PBR materials; Lambert matches the rest of the world and is cheaper. */
export function simplifyMaterials(model: Object3D) {
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.frustumCulled = false;
    const material: unknown = node.material;
    if (material instanceof MeshStandardMaterial) {
      node.material = new MeshLambertMaterial({ color: OUTFIT[material.name] ?? material.color });
    }
  });
}

/** Runs while the model is still in its rest pose, so the headphones land on the ears. */
export function wearHeadphones(model: Object3D) {
  const head = model.getObjectByName("Head");
  if (!head || head.getObjectByName("headphones")) return;
  model.updateMatrixWorld(true);
  const headphones = createHeadphones();
  headphones.name = "headphones";
  headphones.position.copy(model.worldToLocal(head.getWorldPosition(new Vector3()))).add(EAR_OFFSET);
  model.add(headphones);
  head.attach(headphones);
}

export function createAnimator(model: Object3D, clips: AnimationClip[]) {
  const mixer = new AnimationMixer(model);
  const action = (name: string) => mixer.clipAction(clips.find((clip) => clip.name === name)!);
  const idle = action("Idle_Neutral");
  const run = action("Run");
  const gestures = { press: action("Interact"), wave: action("Wave") };
  for (const gesture of Object.values(gestures)) {
    gesture.setLoop(LoopOnce, 1);
    gesture.clampWhenFinished = true;
  }
  let current = idle.play();

  const switchTo = (next: typeof idle) => {
    if (next === current) return;
    next.reset().fadeIn(FADE_SECONDS).play();
    current.fadeOut(FADE_SECONDS);
    current = next;
  };
  mixer.addEventListener("finished", () => switchTo(idle));

  return {
    update(delta: number, moving: boolean, speed: number) {
      run.timeScale = MathUtils.clamp(speed / RUN_STRIDE_SPEED, 1.3, 2.4);
      if (moving) switchTo(run);
      else if (current === run) switchTo(idle);
      mixer.update(delta);
    },
    gesture: (name: keyof typeof gestures) => switchTo(gestures[name]),
    stop: () => mixer.stopAllAction(),
  };
}
