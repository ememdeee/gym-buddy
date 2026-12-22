/**
 * Plays the sound effects on top of the user's music instead of stopping it.
 *
 * iOS gives a web app one audio session. "playback" takes it over and pauses
 * Spotify / Apple Music; "ambient" mixes with them and follows the silent switch
 * (a web page cannot read that switch itself). Ambient is the default;
 * "beepOverMusic" opts into playback.
 * No audio object exists until the user taps something that needs a sound.
 */
import type { Settings } from "../db/types";
import { drawSound, toSoundPack, type SoundEvent, type SoundPack } from "./sounds";

let ctx: AudioContext | null = null;
/** Off until the settings are known, so a muted app never makes a sound at startup. */
let enabled = false;
let mode: "ambient" | "playback" = "ambient";
let pack: SoundPack = "mix";
/** Context clock at the last tap, to notice a context that iOS left frozen. */
let seen: { wall: number; clock: number } | null = null;
let preview: GainNode | null = null;

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

function applySessionType() {
  const nav = navigator as AudioSessionNav;
  try {
    if (nav.audioSession && nav.audioSession.type !== mode) nav.audioSession.type = mode;
  } catch {
    /* not supported */
  }
}

function dropContext() {
  void ctx?.close().catch(() => {});
  ctx = null;
  seen = null;
  preview = null;
}

/** Apply the saved settings. Never creates audio. Switching off also cuts what is still playing. */
export function configureSound(s: Pick<Settings, "soundOn" | "beepOverMusic" | "soundPack">): void {
  enabled = s.soundOn;
  pack = toSoundPack(s.soundPack);
  const next = s.beepOverMusic ? "playback" : "ambient";
  if (next !== mode) {
    mode = next;
    if (ctx) applySessionType();
  }
  if (!enabled) dropContext();
}

/**
 * Call from every tap in a workout. Creates the audio context (iOS requires a tap) and
 * wakes it after a phone call or a locked screen. iOS can leave a context frozen: the
 * clock then stands still between two taps, and only a new context helps.
 */
export function unlockAudio(): void {
  if (!enabled) return;
  try {
    applySessionType();
    if (ctx && seen && Date.now() - seen.wall > 1000 && ctx.currentTime === seen.clock) dropContext();
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    if (!seen || ctx.currentTime !== seen.clock) seen = { wall: Date.now(), clock: ctx.currentTime };
  } catch {
    /* no audio */
  }
}

/** Run now, or right after a quick resume. Too late is worse than silent: old ticks must not pile up. */
function whenRunning(fn: (c: AudioContext) => void): void {
  const c = ctx;
  if (!enabled || !c) return;
  try {
    applySessionType();
    if (c.state === "running") return fn(c);
    const asked = Date.now();
    c.resume().then(
      () => {
        if (c === ctx && c.state === "running" && Date.now() - asked < 500) fn(c);
      },
      () => {},
    );
  } catch {
    /* no audio */
  }
}

/** Play one effect. Silent when sound is off or nothing was tapped yet. */
export function playSound(event: SoundEvent, level = 1): void {
  whenRunning((c) => drawSound(c, c.destination, pack, event, c.currentTime + 0.01, level));
}

/** Rest countdown: softer at 5, full at 1. */
export function playTick(secondsLeft: number): void {
  playSound("tick", [1, 0.9, 0.8, 0.65, 0.55][secondsLeft - 1] ?? 0.55);
}

/** Buddy was tapped. Not in playback mode: a joke must never pause the music. */
export function playBuddy(): void {
  if (mode === "playback") return;
  unlockAudio();
  playSound("buddy");
}

/** Short taste of a pack for Settings: two ticks, rest over, set saved. Call from a tap. */
export function previewPack(id: SoundPack): void {
  unlockAudio();
  whenRunning((c) => {
    preview?.disconnect();
    const out = c.createGain();
    out.connect(c.destination);
    preview = out;
    const t = c.currentTime + 0.05;
    drawSound(c, out, id, "tick", t, 0.9);
    drawSound(c, out, id, "tick", t + 0.6);
    drawSound(c, out, id, "restOver", t + 1.2);
    drawSound(c, out, id, "saved", t + 2.6);
  });
}
