// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import page from "../../index.html?raw";
import { loadSettings } from "../systems/storage";
import { Menu, type Action } from "./menu";

function setup(isTauri: boolean) {
  const markup = new DOMParser().parseFromString(page, "text/html");
  document.body.replaceChildren(markup.querySelector("#stage")!);
  const contextMenu = document.querySelector<HTMLElement>("#context-menu")!;
  const onAction = vi.fn<(action: Action) => void>();
  const menu = new Menu(
    contextMenu,
    document.querySelector("#about")!,
    document.querySelector("#collection")!,
    document.querySelector("#sprite")!,
    isTauri,
    onAction,
  );
  const settings = { ...loadSettings(), typing: false, topmost: true };
  menu.open(50, 150, settings, false, false, true);
  const typing = contextMenu.querySelector<HTMLButtonElement>('[data-action="typing"]')!;
  const topmost = contextMenu.querySelector<HTMLButtonElement>('[data-action="topmost"]')!;
  return { menu, settings, typing, topmost, contextMenu, onAction };
}

describe("右键菜单", () => {
  afterEach(() => document.body.replaceChildren());

  it("桌面显示两个开关，同步状态并分发点击操作", () => {
    const { menu, settings, typing, topmost, onAction } = setup(true);
    expect(typing.hidden).toBe(false);
    expect(typing.textContent).toContain("打字陪伴");
    expect(typing.getAttribute("aria-checked")).toBe("false");
    expect(typing.querySelector(".menu-status")?.textContent).toBe("关");
    expect(topmost.hidden).toBe(false);
    expect(topmost.textContent).toContain("保持在窗口顶层");
    expect(topmost.getAttribute("aria-checked")).toBe("true");
    expect(topmost.querySelector(".menu-status")?.textContent).toBe("开");

    typing.click();
    expect(onAction).toHaveBeenLastCalledWith("typing");
    menu.open(50, 150, { ...settings, typing: true, topmost: false }, false, false, true);
    expect(typing.getAttribute("aria-checked")).toBe("true");
    expect(topmost.getAttribute("aria-checked")).toBe("false");
    topmost.click();
    expect(onAction).toHaveBeenLastCalledWith("topmost");
  });

  it("网页隐藏置顶开关，键盘导航也会跳过它", () => {
    const { typing, topmost, contextMenu, onAction } = setup(false);
    expect(typing.hidden).toBe(false);
    expect(topmost.hidden).toBe(true);
    typing.focus();
    contextMenu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(document.activeElement).toBe(contextMenu.querySelector('[data-scale="0.7"]'));
    topmost.click();
    expect(onAction).not.toHaveBeenCalled();
  });
});
