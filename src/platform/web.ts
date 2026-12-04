import { SPRITE_SIZE, type Point } from "../pet/geometry";
import { fileFood } from "../systems/feeding";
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
      const actual = Math.min(scale, stage.clientWidth / SPRITE_SIZE.width, stage.clientHeight / SPRITE_SIZE.height);
      petWindow.style.setProperty("--scale", String(actual));
      return actual;
    },
    async setAlwaysOnTop() {},
    onFileDrop(receive) {
      stage.addEventListener("dragover", (event) => {
        event.preventDefault();
        if (event.dataTransfer) {
          event.dataTransfer.dropEffect = event.dataTransfer.types.includes("Files") ? "copy" : "none";
        }
      });
      stage.addEventListener("drop", (event) => {
        event.preventDefault();
        // Only file name, size and extension are used. Files are never read, moved, deleted or uploaded.
        const files = Array.from(event.dataTransfer?.files ?? [], ({ name, size }) => fileFood(name, size));
        if (files.length) receive(files);
      });
    },
    async close() {
      petWindow.hidden = true;
      reopen.hidden = false;
      reopen.focus();
    },
  };
}
