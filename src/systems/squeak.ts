// 叫声 = 真实捏捏玩具录音采样（Li 指定的参考音频中截取的一声，
// freesound_community-squeaky-toy-3-98192，80ms，基频约 1260→980Hz 下滑）。
// 不再合成：采样本身就是对的声音，各 kind 只做变速/音量/连发编排。
import squeakUrl from "../assets/squeak.mp3";

export type SqueakKind = "press" | "happy" | "sleepy" | "pop" | "grab" | "land";

interface SqueakVoice {
  offset: number; // 秒
  rate: number; // 播放速率（变速变调）
  gain: number; // 0..1
}

export function squeakPlayback(kind: SqueakKind): SqueakVoice[] {
  switch (kind) {
    case "press":
      return [{ offset: 0, rate: 1, gain: 0.9 }];
    case "happy":
      // 啾啾双声：第二声更快更高，模拟松手回气。
      return [
        { offset: 0, rate: 1, gain: 0.9 },
        { offset: 0.11, rate: 1.16, gain: 0.8 },
      ];
    case "sleepy":
      return [{ offset: 0, rate: 0.7, gain: 0.45 }];
    case "pop":
      return [{ offset: 0, rate: 1.3, gain: 0.7 }];
    case "grab":
      // 被拿起来：短促上扬的一声。
      return [{ offset: 0, rate: 1.22, gain: 0.75 }];
    case "land":
      // 落地：低沉闷啾，像捏捏玩具砸在软垫上。
      return [{ offset: 0, rate: 0.72, gain: 0.6 }];
  }
}

let audio: { context: AudioContext; master: GainNode } | undefined;
let bufferPromise: Promise<AudioBuffer | null> | undefined;
let enabled = true;
let mutedCount = 0;

export function setSqueakEnabled(value: boolean): void {
  if (value === enabled) return;
  enabled = value;
  if (!value) mutedCount++;
  if (audio) audio.master.gain.value = value ? 1 : 0;
}

function loadBuffer(context: AudioContext): Promise<AudioBuffer | null> {
  bufferPromise ??= fetch(squeakUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => context.decodeAudioData(data))
    .catch((error) => {
      bufferPromise = undefined;
      console.warn("Nessie 无法加载叫声采样", error);
      return null;
    });
  return bufferPromise;
}

export async function playSqueak(kind: SqueakKind): Promise<void> {
  if (!enabled) return;
  const requestedBeforeMute = mutedCount;
  try {
    if (!audio) {
      const context = new AudioContext();
      const master = context.createGain();
      master.connect(context.destination);
      audio = { context, master };
    }
    const { context, master } = audio;
    if (context.state === "suspended") {
      const requestedAt = performance.now();
      await context.resume();
      // 浏览器可能等到下一次用户手势才解除暂停。
      if (performance.now() - requestedAt > 180) return;
    }
    if (context.state !== "running" || requestedBeforeMute !== mutedCount) return;

    const buffer = await loadBuffer(context);
    if (!buffer || requestedBeforeMute !== mutedCount) return;

    const now = context.currentTime;
    for (const voice of squeakPlayback(kind)) {
      const source = context.createBufferSource();
      const envelope = context.createGain();
      source.buffer = buffer;
      // 每声 ±3% 随机变速，避免机械重复感。
      source.playbackRate.value = voice.rate * (0.97 + Math.random() * 0.06);
      envelope.gain.value = voice.gain;
      source.connect(envelope).connect(master);
      source.onended = () => {
        source.disconnect();
        envelope.disconnect();
      };
      source.start(now + voice.offset);
    }
  } catch {
    // WebView 和浏览器可以在用户手势前阻止播放。
  }
}
