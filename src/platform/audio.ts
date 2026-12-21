/**
 * Timer sounds that play on top of the user's music instead of stopping it.
 *
 * iOS gives a web app one audio session. "playback" takes it over and pauses
 * Spotify / Apple Music; "ambient" mixes with them (but follows the silent
 * switch). Ambient is the default; "beepOverMusic" opts into playback.
 * Nothing audio-related happens until a workout actually needs a sound.
 */
let ctx: AudioContext | null = null;
let enabled = true;
let mode: "ambient" | "playback" = "ambient";

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

function applySessionType() {
  const nav = navigator as AudioSessionNav;
  try {
    if (nav.audioSession && nav.audioSession.type !== mode) nav.audioSession.type = mode;
  } catch {
    /* not supported */
  }
}

/** Call from a tap. Creates the audio context lazily (iOS requires a user gesture). */
export function unlockAudio(beepOverMusic: boolean): void {
  mode = beepOverMusic ? "playback" : "ambient";
  if (!enabled) return;
  try {
    applySessionType();
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    /* no audio */
  }
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on && ctx) {
    void ctx.close().catch(() => {});
    ctx = null;
  }
}

function tone(freq: number, dur: number, gain = 0.25, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function ready(): boolean {
  if (!enabled || !ctx) return false;
  applySessionType();
  if (ctx.state === "suspended") void ctx.resume();
  return true;
}

export function beep() {
  if (ready()) tone(880, 0.12);
}

/** Short "tik" for the countdown at the end of a rest. */
export function tick() {
  if (ready()) tone(1300, 0.06, 0.35);
}

export function ding() {
  if (!ready()) return;
  tone(1046, 0.25, 0.3);
  tone(1568, 0.5, 0.25, 0.18);
}
