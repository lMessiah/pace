// Short, nonmusical filtered-noise transients. Browser audio starts on user input.
let context: AudioContext | undefined, noise: AudioBuffer | undefined;
export function unlock() {
  if (!window.AudioContext) return;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  if (!noise) {
    noise = context.createBuffer(
      1,
      Math.floor(context.sampleRate * 0.32),
      context.sampleRate,
    );
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
}
const cues: Record<string, number[]> = {
  hit: [625, 110, 0.16, 0.51],
  sweet: [2700, 145, 0.24, 0.63],
  block: [3100, 1900, 0.11, 0.44],
  break: [4000, 300, 0.29, 0.47],
  jump: [290, 900, 0.095, 0.12],
  tech: [2000, 1100, 0.07, 0.29],
  land: [320, 190, 0.09, 0.21],
  dash: [720, 310, 0.125, 0.23],
  fast: [2100, 450, 0.08, 0.08],
  firstBlood: [1750, 450, 0.1, 0.23],
  galeStart: [310, 1680, 0.16, 0.28],
  galeHit: [260, 1450, 0.14, 0.4],
  galeBlock: [900, 2200, 0.1, 0.25],
  armor: [1200, 330, 0.09, 0.18],
};
export function playCue(event: string, volume: number) {
  const c = context,
    recipe = cues[event];
  if (!c || !noise || !recipe || !volume || c.state !== "running") return;
  const [from, to, duration, level] = recipe,
    t = c.currentTime;
  const buffer = c.createBufferSource(),
    filter = c.createBiquadFilter(),
    amp = c.createGain();
  buffer.buffer = noise;
  filter.type = "bandpass";
  filter.Q.value = event === "sweet" || event === "block" ? 7 : 1.1;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + duration);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime((level * volume) / 100, t + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  buffer.connect(filter).connect(amp).connect(c.destination);
  buffer.start(t);
  buffer.stop(t + duration);
}
