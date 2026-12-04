import { BASE_HEIGHT, BASE_WIDTH, type Point } from "../pet/geometry";
import type { Platform } from "./types";

export function webPlatform(stage: HTMLElement, petWindow: HTMLElement, reopen: HTMLElement): Platform {
  let position: Point | null = null;

  return {
    isTauri: false,
    canMove: true,
    getWorkArea: () => ({ left: 0, top: 0, right: stage.clientWidth, bottom: stage.clientHeight }),
    getPosition: async () => position,
    setPosition(next) {
      position = { ...next };
      petWindow.style.setProperty("--x", `${next.x}px`);
      petWindow.style.setProperty("--y", `${next.y}px`);
    },
    async setScale(scale) {
      const actual = Math.min(scale, stage.clientWidth / BASE_WIDTH, stage.clientHeight / BASE_HEIGHT);
      petWindow.style.setProperty("--scale", String(actual));
      return actual;
    },
    async close() {
      petWindow.hidden = true;
      reopen.hidden = false;
      reopen.focus();
    },
  };
}
