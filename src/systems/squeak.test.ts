import { describe, expect, it } from "vitest";
import { squeakPlayback } from "./squeak";

describe("捏捏玩具叫声编排（真实采样）", () => {
  it.each(["press", "happy", "sleepy", "pop", "grab", "land"] as const)("%s 的编排参数合法", (kind) => {
    const voices = squeakPlayback(kind);
    expect(voices.length).toBeGreaterThan(0);
    for (const voice of voices) {
      expect(voice.offset).toBeGreaterThanOrEqual(0);
      expect(voice.rate).toBeGreaterThan(0);
      expect(voice.gain).toBeGreaterThan(0);
      expect(voice.gain).toBeLessThanOrEqual(1);
    }
  });

  it("捏下是原速单声", () => {
    expect(squeakPlayback("press")).toEqual([{ offset: 0, rate: 1, gain: 0.9 }]);
  });

  it("开心是啾啾双声，第二声更快", () => {
    const voices = squeakPlayback("happy");
    expect(voices).toHaveLength(2);
    expect(voices[1].offset).toBeGreaterThan(voices[0].offset);
    expect(voices[1].rate).toBeGreaterThan(voices[0].rate);
  });

  it("困倦更慢更轻", () => {
    const [voice] = squeakPlayback("sleepy");
    expect(voice.rate).toBeLessThan(1);
    expect(voice.gain).toBeLessThan(squeakPlayback("press")[0].gain);
  });

  it("弹出更快", () => {
    const [voice] = squeakPlayback("pop");
    expect(voice.rate).toBeGreaterThan(1);
  });

  it("被拿起是短促上扬的单声", () => {
    const voices = squeakPlayback("grab");
    expect(voices).toHaveLength(1);
    expect(voices[0].rate).toBeGreaterThan(1);
    expect(voices[0].gain).toBeLessThan(squeakPlayback("press")[0].gain);
  });

  it("落地是低沉的单声", () => {
    const voices = squeakPlayback("land");
    expect(voices).toHaveLength(1);
    expect(voices[0].rate).toBeLessThan(1);
    expect(voices[0].gain).toBeLessThan(squeakPlayback("press")[0].gain);
  });
});
