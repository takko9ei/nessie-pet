// @vitest-environment happy-dom

import { LogicalSize, PhysicalPosition, PhysicalSize } from "@tauri-apps/api/dpi";
import { currentMonitor, cursorPosition, getCurrentWindow, type Monitor, type Window } from "@tauri-apps/api/window";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { WINDOW_SIZE } from "../pet/geometry";
import { tauriPlatform } from "./tauri";

vi.mock("@tauri-apps/api/window", () => ({ currentMonitor: vi.fn(), cursorPosition: vi.fn(), getCurrentWindow: vi.fn() }));

function monitor(x: number, y: number, width: number, height: number, scaleFactor = 1): Monitor {
  const position = new PhysicalPosition(x, y);
  const size = new PhysicalSize(width, height);
  return { name: null, position, size, scaleFactor, workArea: { position, size } };
}

function setup() {
  const native = {
    scaleFactor: vi.fn<Window["scaleFactor"]>().mockResolvedValue(1),
    outerPosition: vi.fn<Window["outerPosition"]>().mockResolvedValue(new PhysicalPosition(-400, 50)),
    onMoved: vi.fn<Window["onMoved"]>().mockResolvedValue(() => {}),
    onScaleChanged: vi.fn<Window["onScaleChanged"]>().mockResolvedValue(() => {}),
    setIgnoreCursorEvents: vi.fn<Window["setIgnoreCursorEvents"]>().mockResolvedValue(),
    setPosition: vi.fn<Window["setPosition"]>().mockResolvedValue(),
    setSize: vi.fn<Window["setSize"]>().mockResolvedValue(),
    close: vi.fn<Window["close"]>().mockResolvedValue(),
  };
  vi.mocked(getCurrentWindow).mockReturnValue(native as unknown as Window);
  const current = vi.mocked(currentMonitor).mockResolvedValue(monitor(-1200, 20, 1200, 800));
  const cursor = vi.mocked(cursorPosition).mockResolvedValue(new PhysicalPosition(-300, 170));
  const element = document.createElement("div");
  const captures = vi.fn(() => true);
  const changed = vi.fn();
  return { native, current, cursor, element, captures, changed, start: () => tauriPlatform(element, captures, () => true, changed) };
}

const advance = vi.advanceTimersByTimeAsync;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Windows");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it("穿透中查询失败时，复位经低频重试成功后恢复轮询", async () => {
  const { native, cursor, captures, start } = setup();
  captures.mockReturnValue(false);
  const platform = await start();
  await advance(32);
  expect(native.setIgnoreCursorEvents.mock.calls).toEqual([[true]]);
  cursor.mockRejectedValueOnce(new Error("cursor lost"));
  for (let attempt = 0; attempt < 4; attempt++) native.setIgnoreCursorEvents.mockRejectedValueOnce(new Error("reset failed"));
  await advance(32);
  expect(native.setIgnoreCursorEvents).toHaveBeenCalledTimes(2);
  for (const [index, wait] of [250, 1_000, 2_000, 15_000].entries()) {
    await advance(wait - 1);
    expect(native.setIgnoreCursorEvents).toHaveBeenCalledTimes(2 + index);
    await advance(1);
    expect(native.setIgnoreCursorEvents).toHaveBeenCalledTimes(3 + index);
    expect(native.setIgnoreCursorEvents).toHaveBeenLastCalledWith(false);
  }
  expect(console.warn).toHaveBeenCalledTimes(5);
  await advance(249);
  expect(cursor).toHaveBeenCalledTimes(2);
  await advance(1);
  expect(native.setIgnoreCursorEvents).toHaveBeenLastCalledWith(true);
  await platform.close();
  await advance(100);
  expect(cursor).toHaveBeenCalledTimes(3);
});

it("设置穿透持续失败会退避至低频，成功后恢复正常轮询间隔", async () => {
  const { native, cursor, captures, start } = setup();
  captures.mockReturnValue(false);
  let failures = 4;
  native.setIgnoreCursorEvents.mockImplementation(async (ignore) => {
    if (ignore && failures-- > 0) throw new Error("ignore failed");
  });
  await start();
  await advance(3_282);
  expect(cursor).toHaveBeenCalledTimes(4);
  expect(console.warn).toHaveBeenCalledTimes(4);
  await advance(14_999);
  expect(cursor).toHaveBeenCalledTimes(4);
  await advance(1);
  expect(native.setIgnoreCursorEvents).toHaveBeenLastCalledWith(true);
  await advance(32);
  expect(cursor).toHaveBeenCalledTimes(6);
});

it("移动和 DPI 事件刷新几何快照，查询失败保留上次有效的负坐标和 DPI", async () => {
  const { native, current, cursor, captures, changed, start } = setup();
  const platform = await start();
  if (!platform.isTauri) throw new Error("Expected desktop platform");
  const [[moved]] = native.onMoved.mock.calls;
  const [[scaled]] = native.onScaleChanged.mock.calls;
  const nextOrigin = new PhysicalPosition(-1300, -80);
  native.outerPosition.mockResolvedValue(nextOrigin);
  current.mockResolvedValue(monitor(-2100, -100, 900, 790));
  moved({ event: "tauri://move", id: 1, payload: nextOrigin });
  await advance(0);
  expect(platform.getWorkArea()).toEqual({ left: -2100, top: -100, right: -1200, bottom: 690 });
  expect(await platform.getPosition()).toEqual({ x: -1300, y: -80 });
  expect(changed).toHaveBeenCalledTimes(1);

  native.scaleFactor.mockResolvedValue(2);
  scaled({ event: "tauri://scale-change", id: 2, payload: { scaleFactor: 2, size: new PhysicalSize(688, 796) } });
  await advance(0);
  const lastArea = { left: -1050, top: -50, right: -600, bottom: 345 };
  expect(platform.getWorkArea()).toEqual(lastArea);
  expect(changed).toHaveBeenCalledTimes(2);

  native.scaleFactor.mockResolvedValue(3);
  native.outerPosition.mockResolvedValue(new PhysicalPosition(-80, 40));
  current.mockRejectedValueOnce(new Error("monitor lost"));
  moved({ event: "tauri://move", id: 1, payload: nextOrigin });
  await advance(0);
  cursor.mockResolvedValue(new PhysicalPosition(-1250, -30));
  await advance(32);
  expect(captures).toHaveBeenLastCalledWith(25, 25);
  expect(await platform.getPosition()).toEqual({ x: -650, y: -40 });
  expect(platform.getWorkArea()).toEqual(lastArea);
  expect(changed).toHaveBeenCalledTimes(2);
});

it("几何初始化和原生监听注册失败时使用默认尺寸，低频刷新可恢复并发现静止时的工作区变化", async () => {
  const { native, current, captures, changed, start } = setup();
  native.scaleFactor.mockRejectedValueOnce(new Error("DPI unavailable"));
  native.onMoved.mockRejectedValueOnce(new Error("move listener unavailable"));
  native.onScaleChanged.mockRejectedValueOnce(new Error("scale listener unavailable"));
  const platform = await start();
  expect(await platform.setScale(1.8)).toBe(1);
  expect(native.setSize).not.toHaveBeenCalled();
  await advance(32);
  expect(captures).not.toHaveBeenCalled();
  await advance(1_968);
  expect(platform.getWorkArea()).toEqual({ left: -1200, top: 20, right: 0, bottom: 820 });
  expect(changed).toHaveBeenCalledOnce();
  current.mockResolvedValue(monitor(-1200, 100, 1200, 720));
  await advance(2_000);
  expect(platform.getWorkArea()).toEqual({ left: -1200, top: 100, right: 0, bottom: 820 });
  expect(changed).toHaveBeenCalledTimes(2);
});

it.each([[480, 800, 480 / WINDOW_SIZE.width], [800, 490, 490 / WINDOW_SIZE.height]])(
  "按工作区 %s×%s 钳制桌面缩放，空间恢复后可重新应用请求值",
  async (width, height, expected) => {
    const { native, current, element, start } = setup();
    native.scaleFactor.mockResolvedValue(2);
    current.mockResolvedValue(monitor(-1200, 40, width * 2, height * 2, 2));
    const platform = await start();
    expect(await platform.setScale(1.8)).toBe(expected);
    expect(native.setSize).toHaveBeenLastCalledWith(new LogicalSize(WINDOW_SIZE.width * expected, WINDOW_SIZE.height * expected));
    expect(element.style.getPropertyValue("--scale")).toBe(String(expected));
    current.mockResolvedValue(monitor(-1200, 40, 2_000, 1_800, 2));
    await advance(2_000);
    expect(await platform.setScale(1.8)).toBe(1.8);
  },
);

it("移动失败保留最新目标，后续帧重试并且只在成功后确认位置", async () => {
  const { native, start } = setup();
  let rejectMove!: (error: Error) => void;
  native.setPosition.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectMove = reject; }));
  native.setPosition.mockRejectedValueOnce(new Error("next move failed"));
  const platform = await start();
  if (!platform.isTauri) throw new Error("Expected desktop platform");
  platform.setPosition({ x: -100, y: 90 });
  platform.setPosition({ x: -200, y: 95 });
  platform.setPosition({ x: -300, y: 100 });
  expect(native.setPosition).toHaveBeenCalledOnce();
  rejectMove(new Error("first move failed"));
  await advance(49);
  platform.setPosition({ x: -300, y: 100 });
  expect(native.setPosition).toHaveBeenCalledOnce();
  await advance(1);
  platform.setPosition({ x: -300, y: 100 });
  await advance(50);
  expect(await platform.getPosition()).toEqual({ x: -400, y: 50 });
  platform.setPosition({ x: -300, y: 100 });
  await advance(50);
  platform.setPosition({ x: -300, y: 100 });
  expect(await platform.getPosition()).toEqual({ x: -300, y: 100 });
  expect(native.setPosition.mock.calls.map(([position]) => position)).toEqual([
    new PhysicalPosition(-100, 90), new PhysicalPosition(-300, 100), new PhysicalPosition(-300, 100),
  ]);
});

it("同一失败的移动目标有重试上限，新目标可再次提交", async () => {
  const { native, start } = setup();
  native.setPosition.mockRejectedValue(new Error("move failed"));
  const platform = await start();
  for (let frame = 0; frame < 12; frame++) {
    platform.setPosition({ x: -300, y: 100 });
    await advance(50);
  }
  expect(native.setPosition).toHaveBeenCalledTimes(4);
  native.setPosition.mockResolvedValue();
  platform.setPosition({ x: -299, y: 100 });
  expect(native.setPosition).toHaveBeenLastCalledWith(new PhysicalPosition(-299, 100));
  expect(native.setPosition).toHaveBeenCalledTimes(5);
});
