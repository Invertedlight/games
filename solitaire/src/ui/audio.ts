let context: AudioContext | null = null;

function audio(): AudioContext | null {
  const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  if (context.state === "suspended") void context.resume();
  return context;
}

function tone(freq: number, duration: number, type: OscillatorType, gainValue: number, delay = 0): void {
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

export type SoundName = "flip" | "place" | "foundation" | "invalid" | "win" | "deal";

export function playSound(name: SoundName, enabled: boolean): void {
  if (!enabled) return;
  switch (name) {
    case "flip":
      tone(420, 0.06, "triangle", 0.04);
      break;
    case "place":
      tone(240, 0.07, "sine", 0.05);
      tone(180, 0.05, "triangle", 0.03, 0.02);
      break;
    case "foundation":
      tone(523, 0.08, "sine", 0.05);
      tone(784, 0.1, "sine", 0.04, 0.05);
      break;
    case "deal":
      tone(300, 0.05, "triangle", 0.035);
      break;
    case "invalid":
      tone(140, 0.12, "sawtooth", 0.03);
      break;
    case "win":
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.18, "sine", 0.05, i * 0.12));
      break;
  }
}
