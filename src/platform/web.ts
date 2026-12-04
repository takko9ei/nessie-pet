import { WINDOW_SIZE, type Point } from "../pet/geometry";
import { fileFood } from "../systems/feeding";
import type { Platform } from "./types";

export function webPlatform(stage: HTMLElement, petWindow: HTMLElement, reopen: HTMLElement): Platform {
  let position: Point | null = null;

  return {
    isTauri: false,
    canMove: true,
    getWorkArea() {
      const { width, height } = stage.getBoundingClientRect();
      return { left: 0, top: 0, right: width, bottom: height };
    },
    getPosition: async () => position,
    setPosition(next) {
      position = { ...next };
      petWindow.style.setProperty("--x", `${next.x}px`);
      petWindow.style.setProperty("--y", `${next.y}px`);
    },
    async setScale(scale) {
      const { width, height } = stage.getBoundingClientRect();
      const actual = Math.min(scale, width / WINDOW_SIZE.width, height / WINDOW_SIZE.height);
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
    openRepo() {
      window.open("https://github.com/takko9ei/nessie-pet", "_blank", "noreferrer");
    },
    async close() {
      petWindow.hidden = true;
      reopen.hidden = false;
      reopen.focus();
    },
  };
}
