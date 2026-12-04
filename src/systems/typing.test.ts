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
});
