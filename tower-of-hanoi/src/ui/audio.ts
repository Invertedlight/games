let context: AudioContext | null = null;

function audio(): AudioContext | null {
  const Ctor =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  if (context.state === "suspended") void context.resume();
  return context;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gainValue: number,
  delay = 0,
): void {
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const start = ctx.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noiseBurst(duration: number, gainValue: number, delay = 0): void {
  const ctx = audio();
  if (!ctx) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 420;
  const start = ctx.currentTime + delay;
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
}

export type SoundName = "lift" | "place" | "invalid" | "hint" | "win" | "stack";

export function playSound(name: SoundName, enabled: boolean): void {
  if (!enabled) return;
  switch (name) {
    case "lift":
      tone(520, 0.05, "triangle", 0.035);
      break;
    case "place":
      noiseBurst(0.07, 0.05);
      tone(180, 0.08, "sine", 0.045);
      tone(140, 0.06, "triangle", 0.025, 0.02);
      break;
    case "stack":
      noiseBurst(0.05, 0.035);
      tone(210, 0.05, "sine", 0.03);
      break;
    case "invalid":
      tone(130, 0.12, "sawtooth", 0.03);
      break;
    case "hint":
      tone(660, 0.08, "sine", 0.04);
      tone(880, 0.1, "sine", 0.03, 0.07);
      break;
    case "win":
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.18, "sine", 0.05, i * 0.12));
      break;
  }
}
