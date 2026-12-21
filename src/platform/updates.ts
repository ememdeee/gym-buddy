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
    updateServiceWorker,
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
    needRefresh,
    applyUpdate: () => updateServiceWorker(true),
    justUpdated,
    dismissJustUpdated: () => setJustUpdated(null),
  };
}

/** Manual check from Settings. Resolves to true when a new version was found. */
export async function checkForUpdate(): Promise<"found" | "none" | "offline" | "unavailable"> {
  if (!registration) return "unavailable";
  if (navigator.onLine === false) return "offline";
  try {
    await registration.update();
  } catch {
    return "offline";
  }
  // Give the new worker a moment to install.
  for (let i = 0; i < 20; i++) {
    if (registration.waiting) return "found";
    if (!registration.installing) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return registration.waiting ? "found" : "none";
}
