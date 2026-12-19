export type GraphicsMode = "gpu" | "software" | "unavailable";

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|basic render|software/i;
let detected: GraphicsMode | null = null;

/** Whether WebGL runs on the graphics card. Browser only; the result is cached. */
export function detectGraphics(): GraphicsMode {
  if (detected) return detected;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return (detected = "unavailable");
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return (detected = SOFTWARE_RENDERER.test(renderer) ? "software" : "gpu");
}
