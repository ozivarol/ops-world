import { useSyncExternalStore } from "react";
import { detectGraphics, type GraphicsMode } from "@/lib/graphics";

const subscribe = () => () => {};

/** Null while rendering on the server. */
export function useGraphics(): GraphicsMode | null {
  return useSyncExternalStore(subscribe, detectGraphics, () => null);
}
