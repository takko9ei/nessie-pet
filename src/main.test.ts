// @vitest-environment happy-dom

import { listen } from "@tauri-apps/api/event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import page from "../index.html?raw";
import { createPlatform } from "./platform";
import type { Platform } from "./platform/types";
import { FOCUS_DURATION } from "./systems/focus";
import { setSqueakEnabled } from "./systems/squeak";
import { loadSettings, type Settings } from "./systems/storage";

vi.mock("./platform", () => ({ createPlatform: vi.fn(), isTauri: true }));
vi.mock("./render/hit-test", () => ({ createHitTest: async () => () => "head" }));
vi.mock("./systems/squeak", () => ({ playSqueak: vi.fn(), setSqueakEnabled: vi.fn() }));
vi.mock("./ui/keyhook-debug", () => ({ observeKeyListener: vi.fn(), refreshKeyhookDebug: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));

const key = "nessie-pet:v1:settings";
const startTime = new Date(2026, 11, 4, 23, 40);
type DesktopPlatform = Extract<Platform, { isTauri: true }>;

async function setup(settings: Partial<Settings> = {}, overrides: Partial<DesktopPlatform> = {}) {
  localStorage.setItem(key, JSON.stringify({ lastLaunch: "2026-12-4", roaming: false, ...settings }));
  const markup = new DOMParser().parseFromString(page, "text/html");
  document.body.replaceChildren(markup.querySelector("#stage")!);
  const sprite = document.querySelector<HTMLElement>("#sprite")!;
  const pending = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    pending.set(++frameId, callback);
    return frameId;
  });
  const cancelFrame = vi.fn((id: number) => { pending.delete(id); });
  vi.stubGlobal("cancelAnimationFrame", cancelFrame);
  vi.mocked(listen).mockResolvedValue(() => {});
  vi.mocked(createPlatform).mockResolvedValue({
    isTauri: true,
    canMove: true,
    getWorkArea: () => ({ left: 0, top: 0, right: 1_000, bottom: 800 }),
    getPosition: async () => null,
    setPosition: vi.fn(),
    setScale: async (scale) => scale,
    getAlwaysOnTop: async () => true,
    setAlwaysOnTop: async () => {},
    onFileDrop: vi.fn(),
    openRepo: vi.fn(),
    close: async () => {},
    ...overrides,
  });
  vi.resetModules();
  await import("./main");
  expect(pending.size).toBe(1);

  function openMenu(): void {
    sprite.dispatchEvent(new KeyboardEvent("keydown", { key: "ContextMenu" }));
  }

  function button(action: string): HTMLButtonElement {
    return document.querySelector<HTMLButtonElement>(`#context-menu [data-action="${action}"]`)!;
  }

  function runFrame(time: number): void {
    now = time;
    vi.setSystemTime(startTime.getTime() + time);
    const frames = [...pending];
    pending.clear();
    for (const [, frame] of frames) frame(time);
  }

  function pressPet(): void {
    sprite.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  }

  return { button, openMenu, runFrame, pressPet, pending, cancelFrame };
}

describe("桌宠入口", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(startTime);
    vi.spyOn(HTMLImageElement.prototype, "decode").mockResolvedValue();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    document.body.replaceChildren();
  });

  it("取消已排队的帧，连续退出失败也只恢复一条循环", async () => {
    const close = vi.fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("first close failed"))
      .mockRejectedValueOnce(new Error("second close failed"))
      .mockResolvedValueOnce();
    const { button, openMenu, runFrame, pending, cancelFrame } = await setup({}, { close });

    for (const time of [16, 32]) {
      const [queued] = pending.keys();
      openMenu();
      button("quit").click();
      expect(cancelFrame).toHaveBeenLastCalledWith(queued);
      expect(pending.size).toBe(0);
      await Promise.resolve();
      expect(pending.size).toBe(1);
      runFrame(time);
      expect(pending.size).toBe(1);
    }
    openMenu();
    button("quit").click();
    await Promise.resolve();
    expect(pending.size).toBe(0);
    expect(close).toHaveBeenCalledTimes(3);
  });

  it("位置和按键写入失败后，无新输入也能在后续帧补写", async () => {
    const { runFrame } = await setup();
    const write = vi.fn(localStorage.setItem).mockImplementationOnce(() => {
      throw new Error("storage unavailable");
    });
    vi.stubGlobal("localStorage", { getItem: localStorage.getItem, setItem: write });
    const [, keyListener] = vi.mocked(listen).mock.calls[0];
    keyListener({ event: "nessie:key", id: 1, payload: undefined });

    runFrame(2_000);
    expect(write).toHaveBeenCalledOnce();
    const [, attempted] = write.mock.calls[0];
    const position = { x: (1_000 - 344) * 0.6, y: 800 - 398 };
    expect(JSON.parse(attempted)).toMatchObject({ keys: 1, position });
    expect(loadSettings()).toMatchObject({ keys: 0, position: null });

    runFrame(2_799);
    expect(write).toHaveBeenCalledOnce();
    runFrame(2_800);
    expect(write).toHaveBeenLastCalledWith(key, attempted);
    expect(loadSettings()).toMatchObject({ keys: 1, position });
    runFrame(3_600);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("专注中延后夜间入睡，结束时即使入睡也展示奖励", async () => {
    const { button, openMenu, pressPet, runFrame } = await setup();
    openMenu();
    button("focus").click();
    pressPet();
    pressPet();
    runFrame(16);
    runFrame(1_516);
    expect(document.querySelector("#dreams")!.getAttribute("opacity")).toBe("0");
    expect(document.querySelector("#loot")!.firstChild).toBeNull();

    runFrame(FOCUS_DURATION);
    expect(document.querySelector("#dreams")!.getAttribute("opacity")).toBe("1");
    expect(document.querySelector("#loot .loot-name")!.textContent).toBeTruthy();
    expect(Object.keys(loadSettings().collection)).toHaveLength(1);
    runFrame(FOCUS_DURATION + 16);
    expect(Object.keys(loadSettings().collection)).toHaveLength(1);
  });

  it("投喂达到好感度上限后，仍能从存档读取该数值", async () => {
    const { button, openMenu } = await setup({ affection: Number.MAX_SAFE_INTEGER });
    openMenu();
    button("snack").click();
    expect(loadSettings().affection).toBe(Number.MAX_SAFE_INTEGER);
    openMenu();
    expect(button("pet").disabled).toBe(true);
    expect(button("sleep").disabled).toBe(true);
  });

  it("启动和切换声音都同步音频开关", async () => {
    const { button, openMenu } = await setup({ sound: false });
    expect(setSqueakEnabled).toHaveBeenLastCalledWith(false);
    openMenu();
    button("sound").click();
    expect(setSqueakEnabled).toHaveBeenLastCalledWith(true);
    openMenu();
    button("sound").click();
    expect(setSqueakEnabled).toHaveBeenLastCalledWith(false);
  });

  it("置顶失败时保留已确认状态，下一次成功后更新打开的菜单及存档", async () => {
    const change = vi.fn<(value: boolean) => Promise<void>>().mockResolvedValue();
    const { button, openMenu } = await setup({}, { setAlwaysOnTop: change });
    let rejectChange!: (error: Error) => void;
    change.mockReturnValueOnce(new Promise((_resolve, reject) => { rejectChange = reject; }));
    openMenu();
    const topmost = button("topmost");
    topmost.click();
    openMenu();
    expect(topmost.disabled).toBe(true);
    expect(topmost.getAttribute("aria-checked")).toBe("true");
    expect(loadSettings().topmost).toBe(true);

    rejectChange(new Error("topmost unavailable"));
    await Promise.resolve();
    expect(topmost.disabled).toBe(false);
    expect(topmost.getAttribute("aria-checked")).toBe("true");
    expect(topmost.querySelector(".menu-status")!.textContent).toBe("开");
    expect(loadSettings().topmost).toBe(true);

    topmost.click();
    openMenu();
    await Promise.resolve();
    expect(change.mock.calls).toEqual([[true], [false], [false]]);
    expect(topmost.disabled).toBe(false);
    expect(topmost.getAttribute("aria-checked")).toBe("false");
    expect(topmost.querySelector(".menu-status")!.textContent).toBe("关");
    expect(loadSettings().topmost).toBe(false);
  });

  it("启动时恢复置顶失败会读取实际窗口状态并同步设置", async () => {
    const getAlwaysOnTop = vi.fn(async () => true);
    const { button, openMenu } = await setup({ topmost: false }, {
      setAlwaysOnTop: async () => { throw new Error("topmost unavailable"); },
      getAlwaysOnTop,
    });
    await vi.waitFor(() => expect(loadSettings().topmost).toBe(true));
    openMenu();
    expect(getAlwaysOnTop).toHaveBeenCalledOnce();
    expect(button("topmost").getAttribute("aria-checked")).toBe("true");
  });
});
