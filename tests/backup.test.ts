import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { computeStates } from "../src/coach/history";
import { db, getSettings, saveCheckin } from "../src/db/db";
import { applyBackup, buildBackup, parseBackup } from "../src/db/backup";
import type { Session, SetLog } from "../src/db/types";

const session: Session = {
  id: "s1",
  dayType: "push",
  recommendedDayType: "pull",
  routineVersion: 4,
  status: "completed",
  mode: "normal",
  startedAt: "2026-12-14T10:00:00.000Z",
  endedAt: "2026-12-14T11:00:00.000Z",
  plan: [],
  currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" },
};
const log: SetLog = {
  id: "l1", sessionId: "s1", exerciseId: "barbell-bench-press", setIndex: 1, isWarmup: false,
  recommendedWeightKg: null, weightKg: 50, targetRepMin: 6, targetRepMax: 10, reps: 8, rir: "1-2", pain: false,
  workStartedAt: "2026-12-14T10:05:00.000Z", workEndedAt: "2026-12-14T10:05:40.000Z", restPlannedSec: 150,
};

beforeEach(async () => {
  await Promise.all([db.sessions.clear(), db.setLogs.clear(), db.settings.clear(), db.bodyCheckins.clear()]);
});

describe("export / import", () => {
  it("round-trips through JSON and replace", async () => {
    await db.sessions.put(session);
    await db.setLogs.put(log);
    const text = JSON.stringify(await buildBackup());
    await Promise.all([db.sessions.clear(), db.setLogs.clear()]);
    const parsed = parseBackup(text);
    expect(parsed.sessions).toBe(1);
    expect(parsed.sets).toBe(1);
    await applyBackup(parsed.backup, "replace");
    expect(await db.sessions.count()).toBe(1);
    expect((await db.setLogs.get("l1"))?.weightKg).toBe(50);
  });

  it("an old backup (0-rep set, below-bar weight, no doneSets) still computes", async () => {
    const old = {
      app: "gym-buddy", schemaVersion: 1, exportedAt: "2026-12-14T12:00:00.000Z",
      data: { sessions: [session], setLogs: [{ ...log, weightKg: 10 }, { ...log, id: "l2", setIndex: 2, weightKg: 10, reps: 0, rir: "0" }] },
    };
    await applyBackup(parseBackup(JSON.stringify(old)).backup, "replace");
    const logs = await db.setLogs.toArray();
    expect(logs.map((l) => [l.weightKg, l.reps])).toEqual([[10, 8], [10, 0]]); // stored data untouched
    expect(computeStates(await db.sessions.toArray(), logs)["barbell-bench-press"]?.nextWeightKg).toBe(10);
  });

  it("merge does not duplicate the same ids", async () => {
    await db.sessions.put(session);
    await db.setLogs.put(log);
    const parsed = parseBackup(JSON.stringify(await buildBackup()));
    await applyBackup(parsed.backup, "merge");
    expect(await db.sessions.count()).toBe(1);
    expect(await db.setLogs.count()).toBe(1);
  });

  it("a backup from before bonus sets still imports and feeds the coach", async () => {
    const { trainingHistory } = await import("../src/coach/history");
    const { recommendDay } = await import("../src/coach/recommendDay");
    const old = { app: "gym-buddy", schemaVersion: 1, exportedAt: "2026-12-14T12:00:00.000Z", appVersion: "0.1.3", data: { settings: null, sessions: [session], setLogs: [log] } };
    await applyBackup(parseBackup(JSON.stringify(old)).backup, "replace");
    const hist = trainingHistory(await db.sessions.toArray(), await db.setLogs.toArray());
    expect(hist).toEqual([{ dayType: "push", at: new Date(session.startedAt), valid: true, sets: [{ exerciseId: "barbell-bench-press", rir: "1-2", pain: false }] }]);
    expect(recommendDay(hist, new Date("2026-12-16T10:00:00.000Z")).dayType).toBe("pull");
  });

  it("rejects broken files without touching data", async () => {
    await db.sessions.put(session);
    expect(() => parseBackup("not json")).toThrow(/bukan file backup/);
    expect(() => parseBackup(JSON.stringify({ app: "other" }))).toThrow(/bukan file backup/);
    expect(() => parseBackup(JSON.stringify({ app: "gym-buddy", schemaVersion: 1, exportedAt: "x", data: { sessions: [{ id: 1 }], setLogs: [] } }))).toThrow(/rusak/);
    expect(await db.sessions.count()).toBe(1);
  });
});

describe("recipe change cleanup", () => {
  it("drops a default swap whose exercise is no longer in a recipe", async () => {
    const { cleanSwaps, getSettings, saveSettings } = await import("../src/db/db");
    const { ROUTINES } = await import("../src/data/routines");
    await saveSettings({ exerciseSwaps: { "cable-fly": "pec-deck", "barbell-bench-press": "dumbbell-bench-press", "chest-supported-row": "one-arm-dumbbell-row" } });
    await cleanSwaps(new Set(Object.values(ROUTINES).flatMap((r) => r.items.map((i) => i.exerciseId))));
    expect((await getSettings()).exerciseSwaps).toEqual({ "chest-supported-row": "one-arm-dumbbell-row" });
    expect(ROUTINES.push.items[4].exerciseId).toBe("pec-deck");
  });
});

describe("check-ins in a backup", () => {
  it("survive export and import, both ways", async () => {
    await saveCheckin("2026-12-14", { bodyweightKg: 70.5, sleep: "7-8", protein: null });
    const text = JSON.stringify(await buildBackup());
    for (const mode of ["replace", "merge"] as const) {
      await db.bodyCheckins.clear();
      await applyBackup(parseBackup(text).backup, mode);
      expect(await db.bodyCheckins.toArray()).toEqual([expect.objectContaining({ id: "checkin-2026-12-14", bodyweightKg: 70.5, sleep: "7-8", protein: null })]);
    }
  });

  it("keeps one row per week, and none when every answer is cleared", async () => {
    await saveCheckin("2026-12-14", { bodyweightKg: 70, sleep: null, protein: null });
    await saveCheckin("2026-12-14", { bodyweightKg: 71, sleep: null, protein: "some" });
    expect(await db.bodyCheckins.count()).toBe(1);
    await saveCheckin("2026-12-14", { bodyweightKg: null, sleep: null, protein: null });
    expect(await db.bodyCheckins.count()).toBe(0);
  });

  it("still imports an old backup without check-ins or the new settings", async () => {
    const old = { app: "gym-buddy", schemaVersion: 1, exportedAt: "2026-12-01T00:00:00.000Z", appVersion: "0.1.0", data: { settings: { id: "singleton", mascotName: "Mochi" }, sessions: [session], setLogs: [log] } };
    await applyBackup(parseBackup(JSON.stringify(old)).backup, "replace");
    expect(await db.sessions.count()).toBe(1);
    expect(await getSettings()).toMatchObject({ mascotName: "Mochi", lastReviewWeek: null, checkinSkippedWeek: null });
  });

  it("drops a strange answer instead of refusing the whole file", () => {
    const text = JSON.stringify({ app: "gym-buddy", schemaVersion: 1, exportedAt: "x", data: { sessions: [], setLogs: [], bodyCheckins: [{ id: "c", date: "2026-12-14", bodyweightKg: "abc", sleep: "10", waistCm: 80 }] } });
    expect(parseBackup(text).backup.data.bodyCheckins).toEqual([expect.objectContaining({ id: "c", bodyweightKg: null, sleep: null, waistCm: 80 })]);
  });
});
