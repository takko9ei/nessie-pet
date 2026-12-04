// @vitest-environment happy-dom

import { afterEach, expect, it } from "vitest";
import page from "../../index.html?raw";
import { loadSettings } from "../systems/storage";
import { CollectionPanel } from "./collection";

afterEach(() => document.body.replaceChildren());

it("刷新后选中详情读取最新条目，仅替换解锁的占位卡", () => {
  const markup = new DOMParser().parseFromString(page, "text/html");
  const element = markup.querySelector<HTMLElement>("#collection")!;
  document.body.append(element);
  const panel = new CollectionPanel(element, () => panel.close());
  const settings = loadSettings();
  const firstFound = new Date(2026, 11, 4).toISOString();
  const previous = new Date(2025, 11, 4);
  panel.open({ ...settings, collection: { nessy: { count: 1, firstFound } } });
  const grid = element.querySelector("#collection-grid")!;
  const first = grid.children[0] as HTMLButtonElement;
  const next = grid.children[1];
  const locked = grid.children[2];
  first.focus();
  first.click();

  panel.refresh({
    ...settings,
    collection: { nessy: { count: 2, firstFound: previous.toISOString() }, "long-john-nessy": { count: 1, firstFound } },
  });
  expect(grid.children[0]).toBe(first);
  expect(grid.children[1]).not.toBe(next);
  expect(grid.children[1].tagName).toBe("BUTTON");
  expect(grid.children[2]).toBe(locked);
  expect(first.textContent).toContain("×2");
  expect(document.activeElement).toBe(first);
  expect(element.querySelector("#collection-details")!.textContent).toContain(previous.toLocaleDateString("zh-CN"));
});
