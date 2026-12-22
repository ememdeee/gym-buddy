/**
 * All sound effects, made in code (no samples, works offline).
 *
 * Every pack covers every event. LEVEL keeps the packs equally loud: it was set by
 * rendering each sound offline and measuring the loudest 125 ms above 500 Hz (what a
 * phone speaker can play), so rest over > start / record / done > exercise done >
 * tick > set saved > Buddy. Measure again after changing a sound.
 */
export type SoundEvent = "start" | "saved" | "tick" | "restOver" | "exerciseDone" | "record" | "sessionDone" | "buddy";
export type PackId = "lucu" | "pro" | "real";
/** "mix" is what the user picked by ear: Lucu, with the rest timer from Profesional. */
export type SoundPack = "mix" | PackId;

export const SOUND_PACKS: { id: SoundPack; name: string; about: string }[] = [
  { id: "mix", name: "Campuran", about: "Lucu, dengan timer yang tegas." },
  { id: "lucu", name: "Lucu", about: "Empuk dan membal, seperti Buddy." },
  { id: "pro", name: "Profesional", about: "Pendek dan bersih, seperti jam olahraga." },
  { id: "real", name: "Realistik", about: "Bel ring tinju, stopwatch, besi beradu." },
];

/** Also catches values from older or newer backup files. */
export const toSoundPack = (v: unknown): SoundPack => SOUND_PACKS.find((p) => p.id === v)?.id ?? "mix";

export const packFor = (pack: SoundPack, event: SoundEvent): PackId =>
  pack !== "mix" ? pack : event === "tick" || event === "restOver" ? "pro" : "lucu";

type Ctx = BaseAudioContext;
type Draw = (c: Ctx, out: AudioNode, t: number) => void;

const noises = new WeakMap<Ctx, AudioBuffer>();
function noise(c: Ctx): AudioBuffer {
  let b = noises.get(c);
  if (!b) {
    b = c.createBuffer(1, 48_000, 48_000);
    const d = b.getChannelData(0);
    for (let i = 0, s = 12345; i < d.length; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      d[i] = s / 0x3fffffff - 1;
    }
    noises.set(c, b);
  }
  return b;
}

function env(c: Ctx, out: AudioNode, t: number, dur: number, gain: number, attack: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
}

/** A sine that may slide to another pitch. */
function tone(c: Ctx, out: AudioNode, t: number, f: number, dur: number, gain: number, { to = f, glide = 0.05, attack = 0.006 } = {}) {
  const o = c.createOscillator();
  o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + glide);
  o.connect(env(c, out, t, dur, gain, attack));
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss(c: Ctx, out: AudioNode, t: number, dur: number, gain: number, f: number, q: number, attack = 0.002) {
  const s = c.createBufferSource();
  s.buffer = noise(c);
  const b = c.createBiquadFilter();
  b.type = "bandpass";
  b.frequency.value = f;
  b.Q.value = q;
  s.connect(b).connect(env(c, out, t, dur, gain, attack));
  s.start(t);
  s.stop(t + dur + 0.02);
}

// ---- Lucu ----
function pluk(c: Ctx, o: AudioNode, t: number, f: number, g = 0.5, d = 0.22) {
  tone(c, o, t, f * 0.62, d, g, { to: f, glide: 0.045 });
  tone(c, o, t, f * 1.24, d * 0.6, g * 0.3, { to: f * 2, glide: 0.045 });
  tone(c, o, t, f * 3, d * 0.25, g * 0.08);
}
/** Jelly wobble: the pitch swings and settles. */
function boing(c: Ctx, o: AudioNode, t: number, f: number, g = 0.5, d = 0.5) {
  for (const [m, k] of [[1, 1], [2, 0.35], [3, 0.1]]) {
    const s = c.createOscillator();
    const curve = new Float32Array(64);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * d;
      curve[i] = f * m * (1 - 0.35 * Math.exp(-x * 40) + 0.13 * Math.exp(-x * 6) * Math.sin(2 * Math.PI * 10 * x));
    }
    s.frequency.setValueCurveAtTime(curve, t, d);
    s.connect(env(c, o, t, d, g * k, 0.008));
    s.start(t);
    s.stop(t + d + 0.02);
  }
}

// ---- Profesional ----
function ping(c: Ctx, o: AudioNode, t: number, f: number, g = 0.5, d = 0.4) {
  tone(c, o, t, f, d, g, { attack: 0.003 });
  tone(c, o, t, f * 2, d * 0.5, g * 0.22, { attack: 0.003 });
  tone(c, o, t, f * 4, d * 0.12, g * 0.12, { attack: 0.002 });
}

// ---- Realistik ----
/** [pitch ratio, level, length] per partial */
const BELL = [[0.56, 0.3, 1], [0.92, 0.4, 0.9], [1.19, 0.5, 0.7], [1.71, 0.42, 0.55], [2, 0.3, 0.5], [2.74, 0.3, 0.36], [3.76, 0.2, 0.24], [4.07, 0.14, 0.2]];
const PLATE = [[1, 0.5, 1], [1.47, 0.45, 0.8], [2.09, 0.4, 0.65], [2.56, 0.3, 0.5], [3.93, 0.22, 0.35], [5.1, 0.14, 0.2]];
function bell(c: Ctx, o: AudioNode, t: number, f: number, g = 0.5, d = 1.4) {
  for (const [m, k, l] of BELL) tone(c, o, t, f * m, d * l, g * k, { attack: 0.002 });
  hiss(c, o, t, 0.025, g * 0.5, 4200, 1);
}
function clank(c: Ctx, o: AudioNode, t: number, f: number, g = 0.5, d = 0.3) {
  for (const [m, k, l] of PLATE) tone(c, o, t, f * m, d * l, g * k, { attack: 0.001 });
  hiss(c, o, t, 0.045, g * 0.9, 2600, 0.8);
  tone(c, o, t, 190, 0.09, g * 0.5, { to: 90, glide: 0.07 });
}
function whistle(c: Ctx, o: AudioNode, t: number, d: number, g = 0.5) {
  const trill = c.createOscillator();
  trill.frequency.value = 38;
  const depth = c.createGain();
  depth.gain.value = 0.35;
  const am = c.createGain();
  am.gain.value = 0.65;
  trill.connect(depth).connect(am.gain);
  const e = c.createGain();
  e.gain.setValueAtTime(0.0001, t);
  e.gain.exponentialRampToValueAtTime(g, t + 0.025);
  e.gain.setValueAtTime(g, t + d - 0.05);
  e.gain.exponentialRampToValueAtTime(0.0001, t + d);
  am.connect(e).connect(o);
  for (const [f, k] of [[2350, 0.6], [2790, 0.45]]) {
    const s = c.createOscillator();
    s.frequency.value = f;
    const fm = c.createGain();
    fm.gain.value = 45;
    trill.connect(fm).connect(s.frequency);
    const level = c.createGain();
    level.gain.value = k;
    s.connect(level).connect(am);
    s.start(t);
    s.stop(t + d + 0.02);
  }
  trill.start(t);
  trill.stop(t + d + 0.02);
  hiss(c, o, t, d, g * 0.18, 3000, 1.5, 0.02);
}

export const SOUNDS: Record<PackId, Record<SoundEvent, Draw>> = {
  lucu: {
    start: (c, o, t) => {
      [523, 659, 784].forEach((f, i) => pluk(c, o, t + i * 0.12, f));
      boing(c, o, t + 0.38, 1047, 0.5, 0.55);
    },
    saved: (c, o, t) => pluk(c, o, t, 988, 0.5, 0.16),
    tick: (c, o, t) => pluk(c, o, t, 1175, 0.5, 0.085),
    restOver: (c, o, t) => {
      boing(c, o, t, 1047, 0.5, 0.3);
      boing(c, o, t + 0.2, 1568, 0.5, 0.65);
    },
    exerciseDone: (c, o, t) => {
      pluk(c, o, t, 784);
      pluk(c, o, t + 0.1, 988);
      pluk(c, o, t + 0.2, 1175, 0.5, 0.3);
    },
    record: (c, o, t) => {
      [784, 988, 1175, 1568].forEach((f, i) => pluk(c, o, t + i * 0.09, f));
      boing(c, o, t + 0.38, 1976, 0.45, 0.6);
      [2637, 3136, 3951].forEach((f, i) => tone(c, o, t + 0.5 + i * 0.09, f, 0.16, 0.1));
    },
    sessionDone: (c, o, t) => {
      for (const [d, f] of [[0, 784], [0.15, 784], [0.3, 1047], [0.52, 988], [0.67, 1175]]) pluk(c, o, t + d, f, 0.5, 0.26);
      boing(c, o, t + 0.88, 1568, 0.5, 0.9);
      pluk(c, o, t + 0.88, 1047, 0.3, 0.5);
    },
    buddy: (c, o, t) => {
      tone(c, o, t, 620, 0.09, 0.4, { to: 400, glide: 0.07 });
      tone(c, o, t + 0.07, 430, 0.16, 0.5, { to: 860, glide: 0.09 });
      tone(c, o, t + 0.07, 860, 0.1, 0.15, { to: 1720, glide: 0.09 });
    },
  },
  pro: {
    start: (c, o, t) => {
      ping(c, o, t, 880, 0.45, 0.3);
      ping(c, o, t + 0.16, 1319, 0.5, 0.6);
    },
    saved: (c, o, t) => ping(c, o, t, 1047, 0.5, 0.14),
    tick: (c, o, t) => ping(c, o, t, 1760, 0.5, 0.055),
    restOver: (c, o, t) => {
      for (const [d, a, b] of [[0, 0.3, 0.3], [0.22, 0.7, 0.8]]) {
        ping(c, o, t + d, 1175, 0.35, a);
        ping(c, o, t + d, 1760, 0.4, b);
      }
    },
    exerciseDone: (c, o, t) => {
      ping(c, o, t, 988, 0.45, 0.22);
      ping(c, o, t + 0.12, 1319, 0.5, 0.4);
    },
    record: (c, o, t) => [1047, 1319, 1568, 2093].forEach((f, i) => ping(c, o, t + i * 0.085, f, 0.45, i > 2 ? 0.8 : 0.25)),
    sessionDone: (c, o, t) => {
      ping(c, o, t, 784, 0.4, 0.4);
      ping(c, o, t + 0.18, 1047, 0.4, 0.4);
      ping(c, o, t + 0.36, 1319, 0.4, 0.5);
      for (const f of [1047, 1319, 1568, 2093]) ping(c, o, t + 0.6, f, 0.25, 1.2);
    },
    buddy: (c, o, t) => ping(c, o, t, 1480, 0.5, 0.07),
  },
  real: {
    start: (c, o, t) => bell(c, o, t, 1000, 0.5, 1.7),
    saved: (c, o, t) => clank(c, o, t, 880, 0.5, 0.22),
    tick: (c, o, t) => {
      hiss(c, o, t, 0.014, 0.9, 3400, 2.5, 0.001);
      tone(c, o, t, 2500, 0.03, 0.35, { attack: 0.001 });
      hiss(c, o, t + 0.045, 0.01, 0.4, 2300, 2.5, 0.001);
    },
    restOver: (c, o, t) => {
      bell(c, o, t, 1100, 0.5, 0.7);
      bell(c, o, t + 0.26, 1100, 0.5, 1.4);
    },
    exerciseDone: (c, o, t) => {
      clank(c, o, t, 740, 0.45, 0.3);
      clank(c, o, t + 0.17, 880, 0.5, 0.42);
    },
    record: (c, o, t) => {
      whistle(c, o, t, 0.13);
      whistle(c, o, t + 0.19, 0.34);
      bell(c, o, t + 0.58, 1250, 0.5, 1.2);
    },
    sessionDone: (c, o, t) => {
      for (const d of [0, 0.3, 0.6]) bell(c, o, t + d, 1000, 0.5, d > 0.5 ? 2 : 0.6);
    },
    buddy: (c, o, t) => {
      tone(c, o, t, 260, 0.11, 0.35, { to: 110, glide: 0.08, attack: 0.002 });
      hiss(c, o, t, 0.1, 1, 1100, 0.7, 0.003);
    },
  },
};

const LEVEL: Record<PackId, Record<SoundEvent, number>> = {
  lucu: { start: 0.92, saved: 0.7, tick: 1.23, restOver: 1, exerciseDone: 0.75, record: 0.85, sessionDone: 0.68, buddy: 0.49 },
  pro: { start: 0.91, saved: 0.78, tick: 1.36, restOver: 0.92, exerciseDone: 0.79, record: 0.79, sessionDone: 0.66, buddy: 0.72 },
  real: { start: 0.73, saved: 0.73, tick: 2.66, restOver: 0.95, exerciseDone: 0.95, record: 0.78, sessionDone: 0.74, buddy: 1.14 },
};

/** Schedule one sound at time `t` of the context. `level` 0–1 makes it softer. */
export function drawSound(c: Ctx, out: AudioNode, pack: SoundPack, event: SoundEvent, t: number, level = 1): void {
  const id = packFor(pack, event);
  const g = c.createGain();
  g.gain.value = LEVEL[id][event] * level;
  g.connect(out);
  SOUNDS[id][event](c, g, t);
}
