import Dexie, { type Table } from "dexie";
import type { BodyCheckin, Session, SetLog, Settings } from "./types";

export const SCHEMA_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  id: "singleton",
  workTimerMode: "countUp",
  workTimerSec: 60,
  dayPriority: ["pull", "push", "legs"],
  resetGapDays: 7,
  exerciseSwaps: {},
  restMultiplier: 1,
  soundOn: true,
  beepOverMusic: false,
  soundPack: "mix",
  keepScreenOn: true,
  mascotName: "Buddy",
  lastBackupAt: null,
  lastReviewWeek: null,
  checkinSkippedWeek: null,
  schemaVersion: SCHEMA_VERSION,
};

export class GymDB extends Dexie {
  settings!: Table<Settings, string>;
  sessions!: Table<Session, string>;
  setLogs!: Table<SetLog, string>;
  bodyCheckins!: Table<BodyCheckin, string>;

  constructor(name = "gym-buddy") {
    super(name);
    this.version(1).stores({
      settings: "id",
      sessions: "id, startedAt, status, dayType",
      setLogs: "id, sessionId, exerciseId, workStartedAt",
      bodyCheckins: "id, date",
    });
  }
}

export const db = new GymDB();

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get("singleton");
  return { ...DEFAULT_SETTINGS, ...s };
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: "singleton" });
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Drop default swaps that no longer apply after a recipe change, e.g. after
 * Pec Deck became the default instead of Cable Fly.
 */
export async function cleanSwaps(routineExerciseIds: Set<string>): Promise<void> {
  const s = await db.settings.get("singleton");
  if (!s?.exerciseSwaps) return;
  const next: Record<string, string> = {};
  for (const [from, to] of Object.entries(s.exerciseSwaps)) if (routineExerciseIds.has(from) && from !== to) next[from] = to;
  if (Object.keys(next).length !== Object.keys(s.exerciseSwaps).length) await db.settings.put({ ...s, exerciseSwaps: next });
}

/** Ask the browser to keep our data. No dialog on iOS. */
export async function requestPersistence(): Promise<void> {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {
    /* ignore */
  }
}

/** One check-in per reviewed week, so the id is the week itself. */
export const checkinId = (week: string) => `checkin-${week}`;

export async function saveCheckin(week: string, answers: Pick<BodyCheckin, "bodyweightKg" | "sleep" | "protein">): Promise<void> {
  const id = checkinId(week);
  if (answers.bodyweightKg == null && !answers.sleep && !answers.protein) return db.bodyCheckins.delete(id);
  const old = await db.bodyCheckins.get(id);
  await db.bodyCheckins.put({ ...old, id, date: old?.date ?? new Date().toISOString(), ...answers });
}
