// @vitest-environment happy-dom

import { beforeEach, describe, expect, it } from "vitest";
import { loadSettings, saveSettings } from "./storage";

const key = "nessie-pet:v1:settings";

describe("设置", () => {
  beforeEach(() => localStorage.clear());

  it("首次启动默认开启打字陪伴和窗口置顶", () => {
    expect(loadSettings()).toMatchObject({ typing: true, topmost: true });
  });

  it("旧设置保留原有值并补上新开关的默认值", () => {
    localStorage.setItem(key, JSON.stringify({ sound: false, keys: 42 }));
    expect(loadSettings()).toMatchObject({ sound: false, keys: 42, typing: true, topmost: true });
  });

  it("重新读取时保留两个开关各自的状态", () => {
    saveSettings({ ...loadSettings(), typing: false, topmost: true });
    expect(loadSettings()).toMatchObject({ typing: false, topmost: true });
    saveSettings({ ...loadSettings(), typing: true, topmost: false });
    expect(loadSettings()).toMatchObject({ typing: true, topmost: false });
  });

  it("无效的开关值回退到默认值", () => {
    localStorage.setItem(key, JSON.stringify({ typing: 0, topmost: "false" }));
    expect(loadSettings()).toMatchObject({ typing: true, topmost: true });
  });
});
