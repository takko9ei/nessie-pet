import { invoke } from "@tauri-apps/api/core";
import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import { currentMonitor, cursorPosition, getCurrentWindow } from "@tauri-apps/api/window";
import { fitWindowScale, WINDOW_SIZE, type Point, type WorkArea } from "../pet/geometry";
import { ipcRetryDelay } from "./ipc-retry";
import type { Platform } from "./types";

type DropMetadata = [x: number, y: number, files: [name: string, size: number, extension: string][]];

interface WindowGeometry {
  scaleFactor: number;
  position: Point;
  workArea: WorkArea;
}

const GEOMETRY_REFRESH_INTERVAL = 2_000;
const MOVE_RETRY_INTERVAL = 50;
const MOVE_ATTEMPTS = 4;

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function samePoint(first: Point | undefined, second: Point): boolean {
  return first?.x === second.x && first.y === second.y;
}

function fallbackWorkArea(): WorkArea {
  const display: Screen & { availLeft?: number; availTop?: number } = screen;
  const left = display.availLeft ?? window.screenX;
  const top = display.availTop ?? window.screenY;
  return {
    left, top,
    right: left + (display.availWidth || WINDOW_SIZE.width),
    bottom: top + (display.availHeight || WINDOW_SIZE.height),
  };
}

export async function tauriPlatform(
  petWindow: HTMLElement,
  capturesPointer: (x: number, y: number) => boolean,
  overPet: (x: number, y: number) => boolean,
  geometryChanged: () => void,
): Promise<Platform> {
  const native = getCurrentWindow();
  let geometry: WindowGeometry | undefined;
  let refreshing = false;
  let refreshPending = false;
  let geometryFailed = false;
  let closing = false;
  let desiredPosition: Point | undefined;
  let appliedPosition: Point | undefined;
  let moveVersion = 0;
  let moveFailures = 0;
  let retryMoveAt = -Infinity;
  let moving: Promise<void> | undefined;
  let topmostChange = Promise.resolve();
  let ignoring = false;

  await refreshGeometry();
  const canMove = !navigator.userAgent.includes("Linux") || (geometry !== undefined && await probePositioning(geometry));
  appliedPosition = geometry?.position;
  const refresh = () => { void refreshGeometry(geometryChanged); };
  void native.onMoved(refresh).catch((error) => console.warn("Nessie 无法监听窗口移动", error));
  void native.onScaleChanged(refresh).catch((error) => console.warn("Nessie 无法监听窗口 DPI 变化", error));
  if (canMove) void pollPointer();
  void pollGeometry();

  async function refreshGeometry(onChange?: () => void): Promise<void> {
    if (closing) return;
    refreshPending = true;
    if (refreshing) return;
    refreshing = true;
    while (refreshPending && !closing) {
      refreshPending = false;
      try {
        const version = moveVersion;
        const [monitor, scaleFactor, origin] = await Promise.all([currentMonitor(), native.scaleFactor(), native.outerPosition()]);
        if (!monitor || !Number.isFinite(scaleFactor) || scaleFactor <= 0) throw new Error("Window geometry is unavailable");
        const { position, size } = monitor.workArea;
        if (size.width <= 0 || size.height <= 0) throw new Error("Window work area is empty");
        // A completed move can make an in-flight geometry read stale.
        if (version !== moveVersion) {
          refreshPending = true;
          continue;
        }
        const workArea = {
          left: position.x / scaleFactor,
          top: position.y / scaleFactor,
          right: (position.x + size.width) / scaleFactor,
          bottom: (position.y + size.height) / scaleFactor,
        };
        const old = geometry;
        geometry = { scaleFactor, position: origin, workArea };
        geometryFailed = false;
        if (old?.scaleFactor !== scaleFactor || old.workArea.left !== workArea.left || old.workArea.top !== workArea.top
          || old.workArea.right !== workArea.right || old.workArea.bottom !== workArea.bottom) {
          appliedPosition = origin;
          desiredPosition = undefined;
          onChange?.();
        }
      } catch (error) {
        if (!geometryFailed) console.warn("Nessie 无法刷新窗口几何信息", error);
        geometryFailed = true;
      }
    }
    refreshing = false;
  }

  async function pollGeometry(): Promise<void> {
    // 系统任务栏等工作区变化不一定伴随窗口移动或 DPI 事件。
    while (!closing) {
      await delay(GEOMETRY_REFRESH_INTERVAL);
      await refreshGeometry(geometryChanged);
    }
  }

  async function probePositioning(snapshot: WindowGeometry): Promise<boolean> {
    // GTK can accept a move request on Wayland without ever moving the window.
    const { position: original, scaleFactor, workArea } = snapshot;
    const right = Math.round((workArea.right - WINDOW_SIZE.width) * scaleFactor);
    const x = original.x + 32 <= right ? original.x + 32 : original.x - 32;
    try {
      await native.setPosition(new PhysicalPosition(x, original.y));
      for (let attempt = 0; attempt < 4; attempt++) {
        await delay(45);
        const actual = await native.outerPosition();
        if (Math.abs(actual.x - x) <= 10 && Math.abs(actual.x - original.x) >= 12) {
          snapshot.position = actual;
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }

  async function moveWindow(target: Point): Promise<void> {
    try {
      await native.setPosition(new PhysicalPosition(target.x, target.y));
      moveVersion++;
      if (geometry) geometry.position = target;
      appliedPosition = target;
    } catch (error) {
      if (target === desiredPosition) moveFailures++;
      retryMoveAt = performance.now() + MOVE_RETRY_INTERVAL;
      console.warn("Nessie 无法移动窗口", error);
    }
  }

  async function resetPointer(): Promise<void> {
    let failures = 0;
    while (!closing) {
      try {
        await native.setIgnoreCursorEvents(false);
        ignoring = false;
        return;
      } catch (error) {
        console.warn("Nessie 无法恢复鼠标捕获", error);
        await delay(ipcRetryDelay(failures++));
      }
    }
  }

  async function pollPointer(): Promise<void> {
    let failures = 0;
    let interval = 32;
    while (!closing) {
      await delay(interval);
      if (closing) return;
      if (!geometry) continue;
      try {
        const cursor = await cursorPosition();
        const { position, scaleFactor } = geometry;
        const x = (cursor.x - position.x) / scaleFactor;
        const y = (cursor.y - position.y) / scaleFactor;
        const ignore = !capturesPointer(x, y);
        if (ignore !== ignoring) {
          await native.setIgnoreCursorEvents(ignore);
          ignoring = ignore;
        }
        failures = 0;
        interval = 32;
      } catch (error) {
        console.warn("Nessie cursor hit testing is unavailable", error);
        await resetPointer();
        interval = ipcRetryDelay(failures++);
      }
    }
  }

  return {
    isTauri: true,
    canMove,
    getWorkArea: () => geometry?.workArea ?? fallbackWorkArea(),
    async getPosition() {
      if (!canMove || !geometry) return null;
      const { position, scaleFactor } = geometry;
      return { x: position.x / scaleFactor, y: position.y / scaleFactor };
    },
    setPosition(position) {
      if (!canMove || closing || !geometry) return;
      const { scaleFactor } = geometry;
      const target = { x: Math.round(position.x * scaleFactor), y: Math.round(position.y * scaleFactor) };
      if (!desiredPosition || !samePoint(desiredPosition, target)) {
        desiredPosition = target;
        moveFailures = 0;
      }
      if (moving || samePoint(appliedPosition, target) || moveFailures >= MOVE_ATTEMPTS || performance.now() < retryMoveAt) return;
      moving = moveWindow(desiredPosition).finally(() => { moving = undefined; });
    },
    async setScale(scale) {
      await moving;
      if (!geometry) return 1;
      const actual = fitWindowScale(geometry.workArea, scale);
      await native.setSize(new LogicalSize(WINDOW_SIZE.width * actual, WINDOW_SIZE.height * actual));
      petWindow.style.setProperty("--scale", String(actual));
      return actual;
    },
    getAlwaysOnTop: () => native.isAlwaysOnTop(),
    setAlwaysOnTop(value) {
      const change = topmostChange.then(() => native.setAlwaysOnTop(value));
      topmostChange = change.catch(() => {});
      return change;
    },
    onFileDrop(receive) {
      void native.onDragDropEvent(({ payload }) => {
        const scaleFactor = geometry?.scaleFactor ?? 1;
        const over = (payload.type === "enter" || payload.type === "over")
          && overPet(payload.position.x / scaleFactor, payload.position.y / scaleFactor);
        petWindow.classList.toggle("file-over", over);
      }).catch(console.warn);
      // Native drop events carry paths only. The shell sends file name, size and extension
      // from filesystem metadata. It never reads content, moves, deletes or uploads files.
      void native.listen<DropMetadata>("nessie://file-food", ({ payload: [x, y, files] }) => {
        const scaleFactor = geometry?.scaleFactor ?? 1;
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
