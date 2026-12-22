import { z } from "zod";
import { db, DEFAULT_SETTINGS, getSettings, saveSettings, SCHEMA_VERSION } from "./db";
import type { BodyCheckin, Session, SetLog, Settings } from "./types";

export const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

const dayType = z.enum(["push", "pull", "legs"]);
const rir = z.enum(["0", "1-2", "3+"]).nullable();

const setLogSchema = z.object({
  id: z.string().min(1),
  sessionId: z.string().min(1),
  exerciseId: z.string().min(1),
  setIndex: z.number().int(),
  isWarmup: z.boolean(),
  recommendedWeightKg: z.number().nullable(),
  weightKg: z.number().min(0),
  targetRepMin: z.number(),
  targetRepMax: z.number(),
  reps: z.number().int().min(0),
  rir,
  pain: z.boolean(),
  workStartedAt: z.string(),
  workEndedAt: z.string(),
  restPlannedSec: z.number(),
});

const sessionSchema = z
  .object({
    id: z.string().min(1),
    dayType,
    recommendedDayType: dayType,
    routineVersion: z.number(),
    status: z.enum(["in_progress", "completed", "abandoned"]),
    mode: z.enum(["normal", "short"]),
    startedAt: z.string(),
    endedAt: z.string().optional(),
    plan: z.array(z.object({ exerciseId: z.string(), sets: z.number() }).passthrough()),
    currentStep: z.object({ phase: z.string() }).passthrough(),
    notes: z.string().optional(),
    summary: z.object({}).passthrough().optional(),
  })
  .passthrough();

/** An odd answer is dropped, it never blocks restoring the training data. */
const checkinSchema = z
  .object({
    id: z.string(),
    date: z.string(),
    bodyweightKg: z.number().positive().nullable().optional().catch(null),
    sleep: z.enum(["<6", "6-7", "7-8", "8+"]).nullable().optional().catch(null),
    protein: z.enum(["most", "some", "rarely"]).nullable().optional().catch(null),
  })
  .passthrough();

const backupSchema = z.object({
  app: z.literal("gym-buddy"),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  appVersion: z.string().optional(),
  data: z.object({
    settings: z.object({}).passthrough().nullable().optional(),
    sessions: z.array(sessionSchema),
    setLogs: z.array(setLogSchema),
    exerciseStates: z.array(z.unknown()).optional(),
    bodyCheckins: z.array(checkinSchema).optional(),
  }),
});

export type Backup = z.infer<typeof backupSchema>;

export interface ParsedBackup {
  backup: Backup;
  sessions: number;
  sets: number;
  from: string | null;
  to: string | null;
}

export async function buildBackup(): Promise<Backup> {
  const [settings, sessions, setLogs, bodyCheckins] = await Promise.all([
    getSettings(),
    db.sessions.toArray(),
    db.setLogs.toArray(),
    db.bodyCheckins.toArray(),
  ]);
  return {
    app: "gym-buddy",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    data: { settings, sessions, setLogs, exerciseStates: [], bodyCheckins },
  } as unknown as Backup;
}

export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `gym-buddy-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

/** Validate a file's text. Throws an Error with a readable message. */
export function parseBackup(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("File ini bukan file backup Gym Buddy (format tidak terbaca).");
  }
  const res = backupSchema.safeParse(json);
  if (!res.success) {
    if ((json as { app?: string })?.app !== "gym-buddy") throw new Error("File ini bukan file backup Gym Buddy.");
    throw new Error("File backup rusak atau tidak lengkap. Tidak ada data yang diubah.");
  }
  if (res.data.schemaVersion > SCHEMA_VERSION) {
    throw new Error("File ini dari versi Gym Buddy yang lebih baru. Update app dulu, lalu coba lagi.");
  }
  const dates = res.data.data.sessions.map((s) => s.startedAt).sort();
  return {
    backup: res.data,
    sessions: res.data.data.sessions.length,
    sets: res.data.data.setLogs.filter((l) => !l.isWarmup).length,
    from: dates[0] ?? null,
    to: dates[dates.length - 1] ?? null,
  };
}

/** Replace everything, or merge by id (existing rows with the same id are kept). */
export async function applyBackup(backup: Backup, mode: "replace" | "merge"): Promise<void> {
  const sessions = backup.data.sessions as unknown as Session[];
  const setLogs = backup.data.setLogs as unknown as SetLog[];
  const checkins = (backup.data.bodyCheckins ?? []) as BodyCheckin[];
  const importedSettings = (backup.data.settings ?? {}) as Partial<Settings>;

  await db.transaction("rw", db.sessions, db.setLogs, db.settings, db.bodyCheckins, async () => {
    if (mode === "replace") {
      await Promise.all([db.sessions.clear(), db.setLogs.clear(), db.bodyCheckins.clear()]);
      await db.sessions.bulkPut(sessions);
      await db.setLogs.bulkPut(setLogs);
      await db.bodyCheckins.bulkPut(checkins);
      await db.settings.put({ ...DEFAULT_SETTINGS, ...importedSettings, id: "singleton", schemaVersion: SCHEMA_VERSION });
    } else {
      const haveS = new Set(await db.sessions.toCollection().primaryKeys());
      const haveL = new Set(await db.setLogs.toCollection().primaryKeys());
      const haveC = new Set(await db.bodyCheckins.toCollection().primaryKeys());
      await db.sessions.bulkAdd(sessions.filter((s) => !haveS.has(s.id)));
      await db.setLogs.bulkAdd(setLogs.filter((l) => !haveL.has(l.id)));
      await db.bodyCheckins.bulkAdd(checkins.filter((c) => !haveC.has(c.id)));
    }
  });
}

export async function markBackedUp(): Promise<void> {
  await saveSettings({ lastBackupAt: new Date().toISOString() });
}

export async function deleteAllData(): Promise<void> {
  await db.transaction("rw", db.sessions, db.setLogs, db.settings, db.bodyCheckins, async () => {
    await Promise.all([db.sessions.clear(), db.setLogs.clear(), db.bodyCheckins.clear(), db.settings.clear()]);
  });
}

/** Share Sheet on iPhone (save to Files, AirDrop...), download elsewhere. */
export async function shareOrDownload(fileName: string, text: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([text], fileName, { type: "application/json" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: fileName });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}
