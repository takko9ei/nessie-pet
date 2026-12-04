import { describe, expect, it } from "vitest";
import { squeakParams } from "./squeak";

describe("捏捏玩具音效", () => {
  it.each(["press", "happy", "sleepy", "pop"] as const)("%s 用锯齿波和带通滤波模拟簧片", (kind) => {
    const { waveform, voices } = squeakParams(kind);
    expect(waveform).toBe("sawtooth");
    for (const { bandpass, flutterCents } of voices) {
      expect(bandpass.frequency).toBeGreaterThan(0);
      expect(bandpass.q).toBeGreaterThan(0);
      expect(flutterCents).toBeGreaterThan(0);
    }
  });

  it("捏下时快速起音，随气压衰减降调", () => {
    const { voices } = squeakParams("press");
    expect(voices).toHaveLength(1);
    expect(voices[0]).toMatchObject({
      offset: 0,
      attack: 0.01,
      duration: 0.18,
      pitch: [1100, 700],
    });
  });

  it("开心时在捏下声后 90 毫秒叠加上扬的回气声", () => {
    const { voices } = squeakParams("happy");
    expect(voices).toHaveLength(2);
    expect(voices[0]).toEqual(squeakParams("press").voices[0]);
    expect(voices[1]).toMatchObject({ offset: 0.09, duration: 0.08, pitch: [1200, 1600] });
  });

  it("困倦时声音更低、更慢、更轻", () => {
    const { voices } = squeakParams("sleepy");
    expect(voices).toHaveLength(1);
    expect(voices[0]).toMatchObject({ offset: 0, duration: 0.3, pitch: [650, 480] });
    expect(voices[0].peakGain).toBeLessThan(squeakParams("press").voices[0].peakGain);
  });

  it("弹出时发出短促的下滑捏声", () => {
    const { voices } = squeakParams("pop");
    expect(voices).toHaveLength(1);
    expect(voices[0]).toMatchObject({ offset: 0, duration: 0.065, pitch: [1020, 760] });
  });
});
