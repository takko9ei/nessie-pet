import { invoke } from "@tauri-apps/api/core";
import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import { currentMonitor, cursorPosition, getCurrentWindow, primaryMonitor } from "@tauri-apps/api/window";
import { WINDOW_SIZE, type Point, type WorkArea } from "../pet/geometry";
import type { Platform } from "./types";

type DropMetadata = [x: number, y: number, files: [name: string, size: number, extension: string][]];

export async function tauriPlatform(
  petWindow: HTMLElement,
  capturesPointer: (x: number, y: number) => boolean,
  overPet: (x: number, y: number) => boolean,
  geometryChanged: () => void,
): Promise<Platform> {
  const native = getCurrentWindow();
  let scaleFactor = await native.scaleFactor();
  let physicalPosition: Point = await native.outerPosition().catch(() => ({ x: 0, y: 0 }));
  let workArea = await readWorkArea();
  const canMove = !navigator.userAgent.includes("Linux") || await probePositioning();

  let pendingPosition: Point | null = null;
  let moving: Promise<void> | undefined;
  let topmostChange = Promise.resolve();
  let closing = false;
  let ignoring = false;

  async function moveWindow(): Promise<void> {
    while (pendingPosition) {
      const target = pendingPosition;
      pendingPosition = null;
      if (target.x !== physicalPosition.x || target.y !== physicalPosition.y) {
        await native.setPosition(new PhysicalPosition(target.x, target.y));
        physicalPosition = target;
      }
    }
  }

  async function readWorkArea(): Promise<WorkArea> {
    const monitor = await currentMonitor().catch(() => null) ?? await primaryMonitor().catch(() => null);
    if (!monitor) return { left: 0, top: 0, right: screen.availWidth, bottom: screen.availHeight };
    const { position, size } = monitor.workArea;
    return {
      left: position.x / scaleFactor,
      top: position.y / scaleFactor,
      right: (position.x + size.width) / scaleFactor,
      bottom: (position.y + size.height) / scaleFactor,
    };
  }

  async function probePositioning(): Promise<boolean> {
    // GTK can accept a move request on Wayland without ever moving the window.
    const original = physicalPosition;
    const right = Math.round((workArea.right - WINDOW_SIZE.width) * scaleFactor);
    const x = original.x + 32 <= right ? original.x + 32 : original.x - 32;
    try {
      await native.setPosition(new PhysicalPosition(x, original.y));
      for (let attempt = 0; attempt < 4; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 45));
        const actual = await native.outerPosition();
        if (Math.abs(actual.x - x) <= 10 && Math.abs(actual.x - original.x) >= 12) {
          physicalPosition = actual;
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }

  if (canMove) {
    await native.onScaleChanged(async ({ payload }) => {
      scaleFactor = payload.scaleFactor;
      physicalPosition = await native.outerPosition().catch(() => physicalPosition);
      workArea = await readWorkArea();
      geometryChanged();
    });
    void pollPointer();
  }

  async function pollPointer(): Promise<void> {
    while (!closing) {
      await new Promise((resolve) => setTimeout(resolve, 32));
      if (closing) return;
      try {
        const cursor = await cursorPosition();
        const x = (cursor.x - physicalPosition.x) / scaleFactor;
        const y = (cursor.y - physicalPosition.y) / scaleFactor;
        const ignore = !capturesPointer(x, y);
        if (ignore !== ignoring) {
          await native.setIgnoreCursorEvents(ignore);
          ignoring = ignore;
        }
      } catch (error) {
        if (ignoring) await native.setIgnoreCursorEvents(false).catch(console.warn);
        console.warn("Nessie cursor hit testing is unavailable", error);
        return;
      }
    }
  }

  return {
    isTauri: true,
    canMove,
    getWorkArea: () => workArea,
    async getPosition() {
      if (!canMove) return null;
      physicalPosition = await native.outerPosition().catch(() => physicalPosition);
      return { x: physicalPosition.x / scaleFactor, y: physicalPosition.y / scaleFactor };
    },
    setPosition(position) {
      if (!canMove || closing) return;
      pendingPosition = { x: Math.round(position.x * scaleFactor), y: Math.round(position.y * scaleFactor) };
      moving ??= moveWindow().catch(console.warn).finally(() => { moving = undefined; });
    },
    async setScale(scale) {
      await moving;
      await native.setSize(new LogicalSize(WINDOW_SIZE.width * scale, WINDOW_SIZE.height * scale));
      petWindow.style.setProperty("--scale", String(scale));
      return scale;
    },
    getAlwaysOnTop: () => native.isAlwaysOnTop(),
    setAlwaysOnTop(value) {
      const change = topmostChange.then(() => native.setAlwaysOnTop(value));
      topmostChange = change.catch(() => {});
      return change;
    },
    onFileDrop(receive) {
      void native.onDragDropEvent(({ payload }) => {
        const over = (payload.type === "enter" || payload.type === "over")
          && overPet(payload.position.x / scaleFactor, payload.position.y / scaleFactor);
        petWindow.classList.toggle("file-over", over);
      }).catch(console.warn);
      // Native drop events carry paths only. The shell sends file name, size and extension
      // from filesystem metadata. It never reads content, moves, deletes or uploads files.
      void native.listen<DropMetadata>("nessie://file-food", ({ payload: [x, y, files] }) => {
        if (overPet(x / scaleFactor, y / scaleFactor)) {
          receive(files.map(([name, size, extension]) => ({ name, size, extension })));
        }
      }).catch(console.warn);
    },
    openRepo() {
      void invoke("open_repo").catch(console.warn);
    },
    async close() {
      await native.close();
      closing = true;
    },
  };
}
