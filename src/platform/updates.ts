import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { APP_VERSION } from "../db/backup";

let registration: ServiceWorkerRegistration | undefined;
const LAST_VERSION_KEY = "gym-buddy:last-version";

/**
 * A new version only replaces the app's code (HTML/JS/CSS). Workout data lives in
 * IndexedDB, which an update never touches.
 */
export function useAppUpdate() {
  const {
    needRefresh: [needRefresh],
  } = useRegisterSW({
    onRegisteredSW(_url, r) {
      registration = r;
      if (!r) return;
      // iPhone only checks for a new service worker on launch, so check again
      // when the app comes back to the screen and once an hour.
      const check = () => {
        if (navigator.onLine !== false) void r.update().catch(() => {});
      };
      document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
      setInterval(check, 60 * 60 * 1000);
    },
  });

  // "Nanti" hides the notice; a manual check that finds the update brings it back.
  const [later, setLater] = useState(false);
  const [found, setFound] = useState(false);

  // After an update, say once that it worked.
  const [justUpdated, setJustUpdated] = useState<string | null>(null);
  useEffect(() => {
    try {
      const last = localStorage.getItem(LAST_VERSION_KEY);
      if (last && last !== APP_VERSION) {
        setJustUpdated(APP_VERSION);
        setTimeout(() => setJustUpdated(null), 6000);
      }
      localStorage.setItem(LAST_VERSION_KEY, APP_VERSION);
    } catch {
      /* private mode */
    }
  }, []);

  return {
    ready: needRefresh || found,
    showNotice: (needRefresh || found) && !later,
    remindLater: () => setLater(true),
    check: async () => {
      const r = await checkForUpdate();
      if (r === "found") {
        setFound(true);
        setLater(false);
      }
      return r;
    },
    applyUpdate,
    justUpdated,
    dismissJustUpdated: () => setJustUpdated(null),
  };
}

export type AppUpdate = ReturnType<typeof useAppUpdate>;
export type UpdateCheck = "found" | "none" | "downloading" | "offline" | "unavailable";

/** Switches to the waiting version and reloads, so a tap on "Update" always does something. */
export function applyUpdate(): void {
  let done = false;
  const reload = () => {
    if (done) return;
    done = true;
    window.location.reload();
  };
  const waiting = registration?.waiting;
  if (!waiting) return reload();
  navigator.serviceWorker.addEventListener("controllerchange", reload);
  waiting.postMessage({ type: "SKIP_WAITING" });
  setTimeout(reload, 4000);
}

/** Looks for a new version, and waits up to 20 seconds for it to download. */
async function checkForUpdate(): Promise<UpdateCheck> {
  if (!registration) return "unavailable";
  if (navigator.onLine === false) return "offline";
  try {
    await registration.update();
  } catch {
    return "offline";
  }
  for (let i = 0; i < 80; i++) {
    if (registration.waiting) return "found";
    if (!registration.installing) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  if (registration.waiting) return "found";
  return registration.installing ? "downloading" : "none";
}
