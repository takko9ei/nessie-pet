import { describe, expect, it } from "vitest";
import { squeakParams } from "./squeak";

describe("squeak parameters", () => {
  it("sweeps down and back up for a press", () => {
    expect(squeakParams("press")).toEqual({
      keyframes: [{ t: 0, freq: 1180 }, { t: 0.09, freq: 640 }, { t: 0.16, freq: 940 }],
      duration: 0.2,
      peakGain: 0.16,
    });
  });

  it("repeats a shorter, higher press after 110 ms when happy", () => {
    const press = squeakParams("press");
    const happy = squeakParams("happy");
    expect(happy.repeatAt).toBe(0.11);
    expect(happy.keyframes).toHaveLength(6);
    for (const [index, frame] of press.keyframes.entries()) {
      const first = happy.keyframes[index];
      const second = happy.keyframes[index + press.keyframes.length];
      expect(first.t).toBeCloseTo(frame.t / 2);
      expect(first.freq).toBeCloseTo(frame.freq * 1.15);
      expect(second.t - first.t).toBeCloseTo(0.11);
      expect(second.freq).toBe(first.freq);
    }
    expect(happy.duration).toBe(0.2);
    expect(happy.peakGain).toBe(press.peakGain);
  });

  it("uses a longer, softer, lower sweep on waking", () => {
    expect(squeakParams("sleepy")).toEqual({
      keyframes: [{ t: 0, freq: 700 }, { t: 0.16, freq: 420 }, { t: 0.29, freq: 560 }],
      duration: 0.34,
      peakGain: 0.10,
    });
  });

  it("sweeps upward in 80 ms when surfacing", () => {
    expect(squeakParams("pop")).toEqual({
      keyframes: [{ t: 0, freq: 500 }, { t: 0.08, freq: 1250 }],
      duration: 0.08,
      peakGain: 0.12,
    });
  });
});
