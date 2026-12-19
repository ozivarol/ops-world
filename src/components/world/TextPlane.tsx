import { useEffect, useState } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { textureAnisotropy } from "./textures";

interface TextPlaneProps {
  text: string;
  /** Smaller line above the text; the badge moves up next to it. */
  caption?: string;
  /** World units. */
  height: number;
  /** Fixed width (text shrinks to fit). Omit to size the plane to the text. */
  width?: number;
  color?: string;
  background: string;
  font?: "display" | "mono";
  /** Coloured chip in front of the text, e.g. a status icon or HTTP verb. */
  badge?: { text: string; color: string };
  /** Draw over everything else, for labels that must never be hidden. */
  onTop?: boolean;
}

const PIXEL_HEIGHT = 128;

function draw(canvas: HTMLCanvasElement, props: TextPlaneProps, fontFamily: string) {
  const context = canvas.getContext("2d")!;
  const { text, caption, background, color = "#22304a", width, height } = props;
  const badge = caption === undefined ? props.badge : undefined;
  const padding = PIXEL_HEIGHT * (caption === undefined ? 0.26 : 0.16);
  const captionHeight = caption === undefined ? 0 : PIXEL_HEIGHT * 0.5;
  const fontOf = (size: number) => `700 ${size}px ${fontFamily}`;
  let size = PIXEL_HEIGHT * 0.56;

  const measure = () => {
    context.font = fontOf(size);
    const badgeWidth = badge ? context.measureText(badge.text).width + size * 0.7 : 0;
    const gap = badge ? size * 0.35 : 0;
    return { badgeWidth, gap, total: badgeWidth + gap + context.measureText(text).width };
  };

  let box = measure();
  canvas.height = PIXEL_HEIGHT + captionHeight;
  canvas.width = Math.ceil(width ? (width / height) * canvas.height : box.total + padding * 2);
  const available = canvas.width - padding * 2;
  if (box.total > available) {
    size *= available / box.total;
    box = measure();
  }

  context.fillStyle = background;
  context.beginPath();
  context.roundRect(0, 0, canvas.width, canvas.height, PIXEL_HEIGHT * 0.24);
  context.fill();

  context.font = fontOf(size);
  context.textBaseline = "middle";
  const center = captionHeight * 0.8 + PIXEL_HEIGHT / 2;
  const middle = center + size * 0.06;
  if (badge) {
    context.fillStyle = badge.color;
    context.beginPath();
    context.roundRect(padding, center - size * 0.62, box.badgeWidth, size * 1.24, size * 0.3);
    context.fill();
    context.fillStyle = "#ffffff";
    context.fillText(badge.text, padding + size * 0.35, middle);
  }
  context.fillStyle = color;
  context.fillText(text, padding + box.badgeWidth + box.gap, middle);

  if (caption === undefined) return;
  const captionSize = PIXEL_HEIGHT * 0.4;
  const captionMiddle = PIXEL_HEIGHT * 0.36;
  context.font = fontOf(captionSize);
  context.globalAlpha = 0.7;
  context.fillText(caption, padding, captionMiddle);
  context.globalAlpha = 1;
  if (!props.badge) return;
  const radius = captionSize * 0.62;
  context.fillStyle = props.badge.color;
  context.beginPath();
  context.arc(canvas.width - padding - radius, captionMiddle, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.textAlign = "center";
  context.fillText(props.badge.text, canvas.width - padding - radius, captionMiddle + captionSize * 0.06);
}

/** Text drawn to a canvas texture, so labels are part of the WebGL scene and need no font files. */
export function TextPlane(props: TextPlaneProps) {
  const { text, caption, height, width, color, background, font = "display", badge, onTop = false } = props;
  const [label, setLabel] = useState<{ texture: CanvasTexture; aspect: number } | null>(null);
  const badgeText = badge?.text;
  const badgeColor = badge?.color;

  useEffect(() => {
    let active = true;
    let texture: CanvasTexture | null = null;
    const family = getComputedStyle(document.documentElement).getPropertyValue(`--font-${font}`) || "sans-serif";

    void document.fonts
      .load(`700 64px ${family}`, text)
      .catch(() => [])
      .then(() => {
        if (!active) return;
        const canvas = document.createElement("canvas");
        const chip = badgeText && badgeColor ? { text: badgeText, color: badgeColor } : undefined;
        draw(canvas, { text, caption, height, width, color, background, badge: chip }, family);
        texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = textureAnisotropy();
        setLabel({ texture, aspect: canvas.width / canvas.height });
      });

    return () => {
      active = false;
      texture?.dispose();
    };
  }, [text, caption, height, width, color, background, font, badgeText, badgeColor]);

  if (!label) return null;
  return (
    <mesh renderOrder={onTop ? 20 : 0}>
      <planeGeometry args={[height * label.aspect, height]} />
      <meshBasicMaterial map={label.texture} transparent toneMapped={false} depthTest={!onTop} />
    </mesh>
  );
}
