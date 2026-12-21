type Sentinel = { release: () => Promise<void>; released?: boolean };
let sentinel: Sentinel | null = null;
let wanted = false;

export function wakeLockSupported(): boolean {
  return typeof navigator !== "undefined" && "wakeLock" in navigator;
}

async function acquire() {
  try {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Sentinel> } }).wakeLock;
    if (!wl || document.visibilityState !== "visible") return;
    sentinel = await wl.request("screen");
  } catch {
    sentinel = null;
  }
}

function onVisible() {
  if (wanted && document.visibilityState === "visible" && (!sentinel || sentinel.released)) void acquire();
}

export async function keepScreenOn(on: boolean): Promise<void> {
  wanted = on;
  if (on) {
    document.addEventListener("visibilitychange", onVisible);
    await acquire();
  } else {
    document.removeEventListener("visibilitychange", onVisible);
    try {
      await sentinel?.release();
    } catch {
      /* ignore */
    }
    sentinel = null;
  }
}
