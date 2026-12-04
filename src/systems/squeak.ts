export type SqueakKind = "press" | "happy" | "sleepy" | "pop";

interface SqueakVoice {
  offset: number;
  duration: number;
  attack: number;
  peakGain: number;
  pitch: [startHz: number, endHz: number];
  flutterCents: number;
  bandpass: { frequency: number; q: number };
}

interface SqueakParams {
  waveform: OscillatorType;
  voices: SqueakVoice[];
}

export function squeakParams(kind: SqueakKind): SqueakParams {
  const waveform = "sawtooth";
  const press: SqueakVoice = {
    offset: 0,
    duration: 0.18,
    attack: 0.01,
    peakGain: 0.22,
    pitch: [1100, 700],
    flutterCents: 23,
    bandpass: { frequency: 1550, q: 0.95 },
  };

  switch (kind) {
    case "press":
      return { waveform, voices: [press] };
    case "happy":
      return {
        waveform,
        voices: [press, {
          offset: 0.09,
          duration: 0.08,
          attack: 0.006,
          peakGain: 0.16,
          pitch: [1200, 1600],
          flutterCents: 14,
          bandpass: { frequency: 2100, q: 1.1 },
        }],
      };
    case "sleepy":
      return {
        waveform,
        voices: [{
          offset: 0,
          duration: 0.3,
          attack: 0.02,
          peakGain: 0.09,
          pitch: [650, 480],
          flutterCents: 16,
          bandpass: { frequency: 900, q: 0.9 },
        }],
      };
    case "pop":
      return {
        waveform,
        voices: [{
          ...press,
          duration: 0.065,
          attack: 0.005,
          peakGain: 0.17,
          pitch: [1020, 760],
        }],
      };
  }
}

let audioContext: AudioContext | undefined;
const silentGain = 0.0001;
// 气压起伏引起的轻微颤音，以各声部的时长和幅度缩放。
const pressureFlutter = [0, 0.7, -0.4, 1, -0.8, 0.6, -0.3, 0];

export async function playSqueak(kind: SqueakKind): Promise<void> {
  try {
    audioContext ??= new AudioContext();
    const context = audioContext;
    if (context.state === "suspended") {
      const requestedAt = performance.now();
      await context.resume();
      // 浏览器可能等到下一次用户手势才解除暂停。
      if (performance.now() - requestedAt > 180) return;
    }
    if (context.state !== "running") return;

    const { waveform, voices } = squeakParams(kind);
    const now = context.currentTime;
    const pitchScale = 0.97 + Math.random() * 0.06;
    for (const voice of voices) {
      const oscillator = context.createOscillator();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      const start = now + voice.offset;
      const end = start + voice.duration;
      const [startHz, endHz] = voice.pitch;

      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(startHz * pitchScale, start);
      oscillator.frequency.exponentialRampToValueAtTime(endHz * pitchScale, end);
      const flutter = Float32Array.from(pressureFlutter, (amount) => amount * voice.flutterCents);
      oscillator.detune.setValueCurveAtTime(flutter, start, voice.duration);

      filter.type = "bandpass";
      filter.frequency.value = voice.bandpass.frequency;
      filter.Q.value = voice.bandpass.q;

      envelope.gain.setValueAtTime(silentGain, start);
      envelope.gain.linearRampToValueAtTime(voice.peakGain, start + voice.attack);
      envelope.gain.exponentialRampToValueAtTime(voice.peakGain * 0.14, start + voice.duration * 0.76);
      envelope.gain.exponentialRampToValueAtTime(silentGain, end);

      oscillator.connect(filter).connect(envelope).connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        filter.disconnect();
        envelope.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(end);
    }
  } catch {
    // WebView 和浏览器可以在用户手势前阻止播放。
  }
}
