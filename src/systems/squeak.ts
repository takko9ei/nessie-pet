export type SqueakKind = "press" | "happy" | "sleepy" | "pop";

interface FrequencyKeyframe {
  t: number;
  freq: number;
}

interface SqueakParams {
  keyframes: FrequencyKeyframe[];
  duration: number;
  peakGain: number;
  repeatAt?: number;
}

export function squeakParams(kind: SqueakKind): SqueakParams {
  const press = [
    { t: 0, freq: 1180 },
    { t: 0.09, freq: 640 },
    { t: 0.16, freq: 940 },
  ];

  switch (kind) {
    case "press":
      return { keyframes: press, duration: 0.2, peakGain: 0.16 };
    case "happy": {
      const repeatAt = 0.11;
      const shortPress = press.map(({ t, freq }) => ({ t: t / 2, freq: freq * 1.15 }));
      return {
        keyframes: [...shortPress, ...shortPress.map(({ t, freq }) => ({ t: t + repeatAt, freq }))],
        duration: 0.2,
        peakGain: 0.16,
        repeatAt,
      };
    }
    case "sleepy":
      return {
        keyframes: [{ t: 0, freq: 700 }, { t: 0.16, freq: 420 }, { t: 0.29, freq: 560 }],
        duration: 0.34,
        peakGain: 0.10,
      };
    case "pop":
      return {
        keyframes: [{ t: 0, freq: 500 }, { t: 0.08, freq: 1250 }],
        duration: 0.08,
        peakGain: 0.12,
      };
  }
}

let audioContext: AudioContext | undefined;
const silentGain = 0.0001;

export async function playSqueak(kind: SqueakKind): Promise<void> {
  try {
    audioContext ??= new AudioContext();
    const context = audioContext;
    if (context.state === "suspended") {
      const requestedAt = performance.now();
      await context.resume();
      // A browser may wait for a later user gesture before resolving resume().
      if (performance.now() - requestedAt > 180) return;
    }
    if (context.state !== "running") return;

    const { keyframes, duration, peakGain, repeatAt } = squeakParams(kind);
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const start = context.currentTime;
    const end = start + duration;
    const pitch = 0.94 + Math.random() * 0.12;

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(keyframes[0].freq * pitch, start);
    for (const { t, freq } of keyframes.slice(1)) {
      oscillator.frequency.linearRampToValueAtTime(freq * pitch, start + t);
    }

    envelope.gain.setValueAtTime(silentGain, start);
    envelope.gain.linearRampToValueAtTime(peakGain, start + 0.008);
    if (repeatAt !== undefined) {
      const repeat = start + repeatAt;
      envelope.gain.exponentialRampToValueAtTime(silentGain, repeat - 0.02);
      envelope.gain.setValueAtTime(silentGain, repeat);
      envelope.gain.linearRampToValueAtTime(peakGain, repeat + 0.008);
    }
    envelope.gain.exponentialRampToValueAtTime(silentGain, end);

    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(end);
  } catch {
    // The WebView or browser can block audio until a user gesture.
  }
}
