import { describe, expect, it } from "vitest";
import { TypingTracker } from "./typing";

describe("TypingTracker", () => {
  it("starts inactive before any keypress", () => {
    const tracker = new TypingTracker();
    expect(tracker.active(0)).toBe(false);
  });

  it("stays active until exactly one second after a keypress", () => {
    const tracker = new TypingTracker();
    tracker.hit(0);
    expect(tracker.active(0)).toBe(true);
    expect(tracker.active(999)).toBe(true);
    expect(tracker.active(1_000)).toBe(false);
  });

  it("measures the timeout from the latest keypress", () => {
    const tracker = new TypingTracker();
    tracker.hit(100);
    tracker.hit(950);
    expect(tracker.active(1_100)).toBe(true);
    expect(tracker.active(1_949)).toBe(true);
    expect(tracker.active(1_950)).toBe(false);
  });

  it("启动时关闭打字陪伴会忽略按键", () => {
    const tracker = new TypingTracker(false);
    expect(tracker.hit(100)).toBe(false);
    expect(tracker.active(100)).toBe(false);
  });

  it("关闭时立即结束动画，重新开启后等待新按键", () => {
    const tracker = new TypingTracker();
    expect(tracker.hit(100)).toBe(true);
    tracker.setEnabled(false);
    expect(tracker.active(101)).toBe(false);
    expect(tracker.hit(200)).toBe(false);
    tracker.setEnabled(true);
    expect(tracker.active(201)).toBe(false);
    expect(tracker.hit(300)).toBe(true);
    expect(tracker.active(300)).toBe(true);
  });
});
