/**
 * Offline rest alert while the user is in another app: hand the rest to the
 * iPhone Clock app through a Shortcut the user made once. A web app can't ring
 * in the background by itself, but a Clock timer can, even in silent mode.
 */
export const SHORTCUT_NAME = "Gym Buddy Timer";

export function clockTimerUrl(seconds: number): string {
  const s = Math.max(5, Math.round(seconds));
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${s}`;
}

/** Must be called straight from a tap, or iOS may block the app switch. */
export function startClockTimer(seconds: number): void {
  window.location.href = clockTimerUrl(seconds);
}
