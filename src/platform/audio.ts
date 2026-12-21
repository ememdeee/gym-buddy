let ctx: AudioContext | null = null;
let enabled = true;

/** Must be called from a tap (iOS only allows sound after a user gesture). */
export function unlockAudio(playThroughSilent: boolean): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (playThroughSilent && nav.audioSession) nav.audioSession.type = "playback";
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    // A silent blip keeps the context alive on iOS.
    tone(0, 0.01, 0.0001);
  } catch {
    /* no audio */
  }
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function tone(freq: number, dur: number, gain = 0.25, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq || 440;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function beep() {
  if (!enabled || !ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  tone(880, 0.12);
}

export function ding() {
  if (!enabled || !ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  tone(1046, 0.25, 0.3);
  tone(1568, 0.5, 0.25, 0.18);
}
