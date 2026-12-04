// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { items } from "../data/items";
import { LootPop } from "./loot";

describe("战利品卡片", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("没有动画结束事件时，也会在淡出时间到期后清除", () => {
    const element = document.createElement("div");
    const loot = new LootPop(element, {});
    loot.show(items[0], false);
    vi.advanceTimersByTime(2_639);
    expect(loot.visible).toBe(true);
    vi.advanceTimersByTime(1);
    expect(loot.visible).toBe(false);
  });

  it("被替换的卡片不会清除新卡片，淡出事件仍可提前清除", () => {
    const element = document.createElement("div");
    const loot = new LootPop(element, {});
    loot.show(items[0], false);
    const oldCard = element.firstElementChild!;
    vi.advanceTimersByTime(1_000);
    loot.show(items[1], false);
    const card = element.firstElementChild!;
    const fade = () => new AnimationEvent("animationend", { animationName: "loot-fade" });
    oldCard.dispatchEvent(fade());
    vi.advanceTimersByTime(1_640);
    expect(element.firstElementChild).toBe(card);

    card.dispatchEvent(new AnimationEvent("animationend", { animationName: "loot-rise" }));
    expect(loot.visible).toBe(true);
    card.dispatchEvent(fade());
    expect(loot.visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
