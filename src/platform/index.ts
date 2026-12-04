import type { Platform } from "./types";
import { webPlatform } from "./web";

export const isTauri = "__TAURI_INTERNALS__" in window;

export async function createPlatform(
  stage: HTMLElement,
  petWindow: HTMLElement,
  reopen: HTMLElement,
  capturesPointer: (x: number, y: number) => boolean,
  overPet: (x: number, y: number) => boolean,
  geometryChanged: () => void,
): Promise<Platform> {
  if (!isTauri) return webPlatform(stage, petWindow, reopen);
  const { tauriPlatform } = await import("./tauri");
  return tauriPlatform(petWindow, capturesPointer, overPet, geometryChanged);
}
