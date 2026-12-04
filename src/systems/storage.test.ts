// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings, saveSettings } from "./storage";

const key = "nessie-pet:v1:settings";

function watchWrites() {
  const write = vi.fn(localStorage.setItem);
  vi.stubGlobal("localStorage", { getItem: localStorage.getItem, setItem: write });
  return write;
}

describe("设置", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("首次启动默认开启打字陪伴和窗口置顶", () => {
    expect(loadSettings()).toMatchObject({ typing: true, topmost: true });
  });

  it("旧设置保留原有值并补上新开关的默认值", () => {
    localStorage.setItem(key, JSON.stringify({ sound: false, keys: 42 }));
    expect(loadSettings()).toMatchObject({ sound: false, keys: 42, typing: true, topmost: true });
  });

  it("重新读取时保留两个开关各自的状态", () => {
    expect(saveSettings({ ...loadSettings(), typing: false, topmost: true })).toBe(true);
    expect(loadSettings()).toMatchObject({ typing: false, topmost: true });
    expect(saveSettings({ ...loadSettings(), typing: true, topmost: false })).toBe(true);
    expect(loadSettings()).toMatchObject({ typing: true, topmost: false });
  });

  it("无效的开关值回退到默认值", () => {
    localStorage.setItem(key, JSON.stringify({ typing: 0, topmost: "false" }));
    expect(loadSettings()).toMatchObject({ typing: true, topmost: true });
  });

  it("报告写入失败，并保留已有存档供后续重试", () => {
    const settings = loadSettings();
    saveSettings(settings);
    const write = watchWrites().mockImplementationOnce(() => {
      throw new Error("storage unavailable");
    });

    expect(saveSettings({ ...settings, sound: false })).toBe(false);
    expect(write).toHaveBeenCalledOnce();
    expect(loadSettings().sound).toBe(true);
    expect(saveSettings({ ...settings, sound: false })).toBe(true);
    expect(loadSettings().sound).toBe(false);
  });

  it("合并武士尼斯并保留较早的获得日期，只写回一次", () => {
    const firstFound = "2026-12-04T12:00:00+08:00";
    localStorage.setItem(key, JSON.stringify({
      affection: 42,
      collection: {
        "samurai-nessy": { count: 2, firstFound },
        "patchwork-nessy": { count: 3, firstFound: "2026-12-04T09:00:00Z" },
      },
    }));
    const write = watchWrites();
    const expected = { "patchwork-nessy": { count: 5, firstFound } };

    expect(loadSettings()).toMatchObject({ affection: 42, collection: expected });
    expect(JSON.parse(localStorage.getItem(key)!).collection).toEqual(expected);
    expect(loadSettings().collection).toEqual(expected);
    expect(write).toHaveBeenCalledOnce();
  });

  it("迁移没有补丁尼斯的旧存档，并在写回失败后保留待保存状态", () => {
    const legacy = { count: 2, firstFound: "2026-12-04T08:00:00Z" };
    localStorage.setItem(key, JSON.stringify({ collection: { "samurai-nessy": legacy } }));
    watchWrites().mockImplementationOnce(() => {
      throw new Error("storage unavailable");
    });

    const onMigrationSaveFailed = vi.fn();
    const settings = loadSettings(onMigrationSaveFailed);
    expect(onMigrationSaveFailed).toHaveBeenCalledOnce();
    expect(settings.collection).toEqual({ "patchwork-nessy": legacy });
    expect(saveSettings(settings)).toBe(true);
    expect(loadSettings().collection).toEqual({ "patchwork-nessy": legacy });
  });

  it("合并数量钳制在安全整数上限，现有日期较早时保留它", () => {
    const firstFound = "2026-12-04T08:00:00Z";
    localStorage.setItem(key, JSON.stringify({
      collection: {
        "samurai-nessy": { count: 2, firstFound: "2026-12-05T08:00:00Z" },
        "patchwork-nessy": { count: Number.MAX_SAFE_INTEGER, firstFound },
      },
    }));

    expect(loadSettings().collection).toEqual({
      "patchwork-nessy": { count: Number.MAX_SAFE_INTEGER, firstFound },
    });
  });
});
