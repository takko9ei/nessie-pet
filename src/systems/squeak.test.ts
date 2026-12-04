import { afterEach, describe, expect, it, vi } from "vitest";
import design from "../../docs/DESIGN.md?raw";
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

describe("采样播放", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function setup() {
    const buffer = {} as AudioBuffer;
    const destination = {};
    const makeGain = () => ({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() });
    const makeSource = () => ({
      playbackRate: { value: 1 }, connect: vi.fn((target: ReturnType<typeof makeGain>) => target),
      start: vi.fn(), disconnect: vi.fn(),
    });
    const context = {
      state: "running",
      currentTime: 2,
      destination,
      createGain: vi.fn(makeGain),
      createBufferSource: vi.fn(makeSource),
      decodeAudioData: vi.fn(async (_data: ArrayBuffer) => buffer),
    };
    const response = {
      ok: true, status: 200, arrayBuffer: vi.fn(async () => new ArrayBuffer(1)),
    };
    const fetchSample = vi.fn(async () => response);
    vi.stubGlobal("fetch", fetchSample);
    vi.stubGlobal("AudioContext", class { constructor() { return context; } });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.resetModules();
    const { playSqueak, setSqueakEnabled } = await import("./squeak");
    return { playSqueak, setSqueakEnabled, context, response, fetchSample, buffer };
  }

  it.each(["HTTP", "请求", "读取", "解码"])("%s 失败后的下一次播放重试，成功后复用", async (stage) => {
    const { playSqueak, context, fetchSample, response } = await setup();
    const error = new Error("sample unavailable");
    switch (stage) {
      case "HTTP":
        fetchSample.mockResolvedValueOnce({ ...response, ok: false, status: 503 });
        break;
      case "请求": fetchSample.mockRejectedValueOnce(error); break;
      case "读取": response.arrayBuffer.mockRejectedValueOnce(error); break;
      case "解码": context.decodeAudioData.mockRejectedValueOnce(error); break;
    }

    await Promise.all([playSqueak("happy"), playSqueak("press")]);
    expect(fetchSample).toHaveBeenCalledOnce();
    expect(context.createBufferSource).not.toHaveBeenCalled();
    if (stage === "HTTP") expect(response.arrayBuffer).not.toHaveBeenCalled();

    await playSqueak("press");
    await playSqueak("land");
    expect(fetchSample).toHaveBeenCalledTimes(2);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(stage === "解码" ? 2 : 1);
    expect(context.createBufferSource).toHaveBeenCalledTimes(2);
  });

  it("立即通过同一个主增益静音已安排的两个声部，并在开启时恢复", async () => {
    const { playSqueak, setSqueakEnabled, context } = await setup();
    await playSqueak("happy");
    const [master, first, second] = context.createGain.mock.results.map(({ value }) => value);
    const sources = context.createBufferSource.mock.results.map(({ value }) => value);
    expect(master.connect).toHaveBeenCalledExactlyOnceWith(context.destination);
    expect(first.connect).toHaveBeenCalledExactlyOnceWith(master);
    expect(second.connect).toHaveBeenCalledExactlyOnceWith(master);
    expect(sources[0].connect).toHaveBeenCalledExactlyOnceWith(first);
    expect(sources[1].connect).toHaveBeenCalledExactlyOnceWith(second);
    expect(sources[0].start).toHaveBeenCalledExactlyOnceWith(2);
    expect(sources[1].start).toHaveBeenCalledExactlyOnceWith(2.11);

    setSqueakEnabled(false);
    expect(master.gain.value).toBe(0);
    await playSqueak("press");
    expect(context.createBufferSource).toHaveBeenCalledTimes(2);
    setSqueakEnabled(true);
    expect(master.gain.value).toBe(1);
    await playSqueak("land");
    expect(context.createGain.mock.results[3].value.connect).toHaveBeenCalledExactlyOnceWith(master);
  });

  it.each([false, true])("解码中关闭声音会撤销等待播放的请求（提前恢复 %s）", async (reenable) => {
    const { playSqueak, setSqueakEnabled, context, fetchSample, buffer } = await setup();
    let finishDecode!: (audio: AudioBuffer) => void;
    context.decodeAudioData.mockReturnValueOnce(new Promise((resolve) => { finishDecode = resolve; }));
    const waiting = playSqueak("happy");
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledOnce());
    setSqueakEnabled(false);
    if (reenable) setSqueakEnabled(true);
    finishDecode(buffer);
    await waiting;
    expect(context.createBufferSource).not.toHaveBeenCalled();
    setSqueakEnabled(true);
    await playSqueak("press");
    expect(fetchSample).toHaveBeenCalledOnce();
    expect(context.createBufferSource).toHaveBeenCalledOnce();
  });
});

it("设计文档的声音章节记录 MP3 和六种采样编排", () => {
  const section = design.split("## 啾啾声\n")[1].split("\n## ")[0];
  const kinds = [...section.matchAll(/^\| `(\w+)` \|/gm)].map((match) => match[1]);
  expect(section).toContain("src/assets/squeak.mp3");
  expect(kinds).toEqual(["press", "happy", "sleepy", "pop", "grab", "land"]);
  expect(section).not.toMatch(/合成|锯齿波|带通滤波/);
});
