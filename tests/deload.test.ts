import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { deloadOffer, deloadStatus, endDeload, isDeload, lastDeloadDay, snoozeDeload, startDeload, type DeloadSettings } from "../src/coach/deload";
import { computeStates, trainingHistory } from "../src/coach/history";
import { buildPlan, repHint } from "../src/coach/plan";
import { progressByExercise } from "../src/coach/progress";
import { recommendDay } from "../src/coach/recommendDay";
import { buildSummary } from "../src/coach/summary";
import { bonusSets, coverage } from "../src/coach/volume";
import { weeklyReview } from "../src/coach/weekly";
import { applyBackup, buildBackup, parseBackup } from "../src/db/backup";
import { db, getSettings, saveSettings } from "../src/db/db";
import type { DayType, Rir } from "../src/data/types";
import type { Session, SetLog } from "../src/db/types";
import { saveWorkSet, swapExercise } from "../src/session/engine";

// Synthetic data only. Day 0 is Monday 5 Oct 2026.
const at = (day: number, h = 18) => new Date(2026, 9, 5 + day, h);
type Row = { day: number; type?: DayType; ex?: string[]; kg?: number; reps?: number[]; rir?: Rir; pain?: boolean; deload?: boolean; status?: Session["status"] };

function data(rows: Row[]) {
  const sessions: Session[] = [];
  const logs: SetLog[] = [];
  rows.forEach((r, i) => {
    const id = `s${i}`;
    const t = at(r.day).toISOString();
    sessions.push({
      id, dayType: r.type ?? "push", recommendedDayType: "push", routineVersion: 1, status: r.status ?? "completed", mode: "normal", startedAt: t, endedAt: t,
      plan: [], currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" }, ...(r.deload ? { deload: true } : {}),
    });
    for (const exerciseId of r.ex ?? ["barbell-bench-press"]) {
      (r.reps ?? [8, 8, 8]).forEach((reps, n) =>
        logs.push({
          id: `${id}-${exerciseId}-${n}`, sessionId: id, exerciseId, setIndex: n + 1, isWarmup: false, recommendedWeightKg: null, weightKg: r.kg ?? 50, targetRepMin: 6, targetRepMax: 10,
          reps, rir: r.rir ?? "1-2", pain: !!r.pain, workStartedAt: t, workEndedAt: t, restPlannedSec: 90,
        }),
      );
    }
  });
  return { sessions, logs };
}
/** `n` weeks with sessions on the given weekdays (Monday = 0). */
const weeks = (n: number, days = [0, 3], from = 0): Row[] => Array.from({ length: n }, (_, w) => days.map((d) => ({ day: (from + w) * 7 + d }))).flat();
const offer = (rows: Row[], now: Date, set: DeloadSettings = {}) => {
  const d = data(rows);
  return deloadOffer(d.sessions, d.logs, set, now);
};
const bench = "barbell-bench-press";

describe("offer after 6 training weeks", () => {
  it("comes when the 6th week is over, not before", () => {
    expect(offer(weeks(6), at(42, 8))).toMatchObject({ kind: "weeks", text: expect.stringContaining("6 minggu") });
    expect(offer(weeks(6), at(41, 8))).toBeNull();
    expect(offer(weeks(5), at(35, 8))).toBeNull();
  });
  it("a week with one session does not count, and does not reset", () => {
    const rows = [...weeks(3), { day: 21 }, { day: 27 }, ...weeks(2, [0, 3], 4)];
    expect(offer(rows, at(42, 8))?.kind).toBe("weeks");
    const thin = rows.filter((r) => r.day !== 27);
    // 21 -> 28 is a gap of 7 days: that is a break
    expect(offer(thin, at(42, 8))).toBeNull();
    const single = [...weeks(3, [0, 5]), { day: 24 }, ...weeks(2, [0, 3], 4)];
    expect(offer(single, at(42, 8))).toBeNull(); // 5 weeks
    expect(offer([...single, ...weeks(1, [0, 3], 6)], at(49, 8))?.text).toContain("6 minggu");
  });
  it("counts again from a break of 7+ days", () => {
    expect(offer([...weeks(4), ...weeks(4, [0, 3], 5)], at(63, 8))).toBeNull();
    expect(offer([...weeks(4), ...weeks(6, [0, 3], 5)], at(77, 8))?.kind).toBe("weeks");
  });
  it("is quiet when the user is on a break right now", () => {
    expect(offer(weeks(6), at(45, 8))).toBeNull();
  });
  it("counts again from the last deload, also when only the session flag is left", () => {
    const rows = [...weeks(6), ...weeks(1, [0, 3], 6).map((r) => ({ ...r, deload: true })), ...weeks(5, [0, 3], 7)];
    const set = startDeload(at(42, 8));
    expect(offer(rows, at(84, 8), set)).toBeNull();
    expect(offer(rows, at(84, 8))).toBeNull();
    expect(offer([...rows, ...weeks(1, [0, 3], 12)], at(91, 8), set)?.text).toContain("6 minggu");
  });
  it("ignores sessions that are still running or stopped early", () => {
    const rows = weeks(6).map((r) => (r.day === 38 ? { ...r, status: "in_progress" as const } : r));
    expect(offer(rows, at(42, 8))).toBeNull();
  });
});

describe("offer after a performance drop", () => {
  const three = [bench, "pec-deck", "triceps-rope-pushdown"];
  it("3 exercises that missed repMin twice in a row", () => {
    expect(offer([{ day: 0, ex: three, reps: [5, 5] }, { day: 4, ex: three, reps: [5, 4] }], at(6))).toMatchObject({ kind: "performance", text: expect.stringContaining("3 latihan") });
  });
  it("not with 2 exercises, not after one miss, not with pain, not when only later sets drop", () => {
    const run = (a: Partial<Row>, b: Partial<Row>) => offer([{ day: 0, ex: three, reps: [5, 5], ...a }, { day: 4, ex: three, reps: [5, 5], ...b }], at(6));
    expect(run({ ex: three.slice(1) }, {})).toBeNull();
    expect(run({ reps: [8, 8] }, {})).toBeNull();
    expect(run({}, { pain: true })).toBeNull();
    expect(run({}, { reps: [8, 5] })).toBeNull();
  });
  it("both sessions must be in the last 14 days", () => {
    const rows = [{ day: 0, ex: three, reps: [5] }, { day: 5, ex: [] }, { day: 10, ex: three, reps: [5] }];
    expect(offer(rows, at(14))?.kind).toBe("performance");
    expect(offer(rows, at(15))).toBeNull();
  });
  it("misses from before a deload do not count", () => {
    const rows = [{ day: 0, ex: three, reps: [5] }, { day: 3, ex: three, reps: [5], deload: true }, { day: 6, ex: three, reps: [5] }];
    expect(offer(rows, at(7))).toBeNull();
  });
});

describe("accept, snooze, stop", () => {
  const now = at(42, 8);
  it("lasts 7 days with today as day 1", () => {
    const set = startDeload(now);
    expect([isDeload(set, now), isDeload(set, at(48, 23)), isDeload(set, at(49, 0))]).toEqual([true, true, false]);
    expect(lastDeloadDay(set).getDate()).toBe(at(48).getDate());
    expect(offer(weeks(6), now, set)).toBeNull();
    expect(isDeload({}, now)).toBe(false);
  });
  it("'Nanti dulu' is quiet for a week, then asks again", () => {
    const rows = weeks(7);
    expect(offer(rows, at(48), snoozeDeload(now))).toBeNull();
    expect(offer(rows, at(49, 8), snoozeDeload(now))?.kind).toBe("weeks");
  });
  it("stopping early: an unused deload is undone, a used one counts", () => {
    const set = startDeload(now);
    const undone = { ...set, ...endDeload(data(weeks(6)).sessions, set, now) };
    expect(undone).toMatchObject({ lastDeloadAt: null, deloadUntil: null });
    expect(offer(weeks(7), at(49, 8), undone)?.kind).toBe("weeks");
    const rows = [...weeks(6), { day: 42, deload: true }];
    const used = { ...set, ...endDeload(data(rows).sessions, set, at(44)) };
    expect(isDeload(used, at(44))).toBe(false);
    expect(offer([...rows, { day: 45 }], at(49, 8), used)).toBeNull();
  });
});

describe("deload plan", () => {
  const settings = { exerciseSwaps: { "dumbbell-bench-press": bench }, restMultiplier: 1 };
  const states = (rows: Row[]) => {
    const d = data(rows);
    return computeStates(d.sessions, d.logs);
  };
  it("about half the sets, also in short mode but not halved twice", () => {
    expect(buildPlan("push", "normal", settings, {}, at(1), true).map((p) => p.sets)).toEqual([2, 2, 1, 2, 1, 2, 1, 1]);
    expect(buildPlan("pull", "short", settings, {}, at(1), true).map((p) => p.sets)).toEqual([2, 2, 2, 2]);
  });
  it("90% of the working weight in whole steps, also when the weight was due to go up", () => {
    const st = states([{ day: 0, reps: [10, 10, 10] }]);
    expect(st[bench]!.nextWeightKg).toBe(52.5);
    const p = buildPlan("push", "normal", settings, st, at(3), true)[0];
    expect(p).toMatchObject({ recommendedKg: 45, currentKg: 45, trend: "down", repMin: 6, repMax: 10, deload: true });
    expect(p.reason).toBe("Minggu ringan: cukup 45 kg, biasanya 50 kg. Sisakan 3+ rep.");
    expect(buildPlan("push", "normal", settings, st, at(3))[0]).toMatchObject({ recommendedKg: 52.5, sets: 3 });
  });
  it("never harder than the normal advice after a long break", () => {
    expect(buildPlan("push", "normal", settings, states([{ day: 0 }]), at(40), true)[0].recommendedKg).toBe(40);
  });
  it("more help on assisted machines, same weight when one step is too much", () => {
    const st = states([{ day: 0, ex: ["assisted-pull-up"], kg: 50 }, { day: 1, ex: ["dumbbell-lateral-raise"], kg: 7.5 }]);
    const swaps = { exerciseSwaps: { "lat-pulldown": "assisted-pull-up" }, restMultiplier: 1 };
    expect(buildPlan("pull", "normal", swaps, st, at(3), true)[1]).toMatchObject({ recommendedKg: 55, trend: "down" });
    expect(buildPlan("push", "normal", settings, st, at(3), true)[3]).toMatchObject({ recommendedKg: 7.5, trend: "same", reason: expect.stringContaining("beban tetap") });
  });
  it("a new exercise stays empty, and a swap in the session stays light", () => {
    expect(buildPlan("push", "normal", settings, {}, at(3), true)[0]).toMatchObject({ recommendedKg: null, trend: "new" });
    const st = states([{ day: 0 }]);
    const plan = buildPlan("push", "normal", { ...settings, exerciseSwaps: {} }, st, at(3), true);
    const s = { ...data([{ day: 3, deload: true }]).sessions[0], plan, currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "intro" as const } };
    expect(swapExercise(s, bench, st, at(3)).plan[0]).toMatchObject({ sets: 2, recommendedKg: 45, deload: true });
  });
  it("rep hint asks to stop early instead of one more rep", () => {
    const st = states([{ day: 0, reps: [9, 8, 8] }]);
    const h = repHint(st[bench], buildPlan("push", "normal", settings, st, at(3), true)[0], 1);
    expect(h).toMatchObject({ reps: 9, goal: "Minggu ringan: stop saat masih sisa 3+ rep." });
  });
  it("no 'too light' advice between sets, but too heavy still gets help", () => {
    const save = (deload: boolean, reps: number, rir: Rir) => {
      const plan = buildPlan("push", "normal", settings, states([{ day: 0 }]), at(3), deload);
      const s = { ...data([{ day: 3 }]).sessions[0], plan, currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 9, phase: "log" as const } };
      return saveWorkSet(s, reps, rir, at(3).getTime()).session.currentStep;
    };
    expect(save(false, 10, "3+").suggestion?.weightKg).toBe(52.5);
    expect(save(true, 10, "3+").suggestion).toBeUndefined();
    expect(save(true, 10, "3+").coachNote).toContain("Itu target minggu ringan");
    expect(save(true, 8, "1-2").coachNote).toContain("sisakan 3+ rep");
    expect(save(true, 3, "0").suggestion?.weightKg).toBeLessThan(45);
  });
});

describe("progression ignores the deload", () => {
  const normal: Row[] = [{ day: 0, reps: [8, 8, 8] }, { day: 7, reps: [10, 10, 10] }];
  const light: Row = { day: 14, kg: 45, reps: [15, 15], rir: "3+", deload: true };
  const state = (rows: Row[]) => {
    const d = data(rows);
    return computeStates(d.sessions, d.logs)[bench]!;
  };
  it("keeps everything but the date, so there is no false break", () => {
    const a = state(normal);
    const b = state([...normal, light]);
    expect(b).toEqual({ ...a, lastPerformedAt: at(14).toISOString() });
    // 15 days after the last normal session, 8 after the light one
    const plan = buildPlan("push", "normal", { exerciseSwaps: { "dumbbell-bench-press": bench }, restMultiplier: 1 }, { [bench]: b }, at(22));
    expect(plan[0]).toMatchObject({ recommendedKg: 52.5, trend: "up" });
  });
  it("a fail streak goes on across the deload", () => {
    const miss = (day: number): Row => ({ day, reps: [5, 5, 5], rir: "0" });
    expect(state([miss(0), { ...light, day: 8 }, miss(16)]).nextWeightKg).toBeLessThan(50);
  });
  it("pain in the deload stops the planned increase", () => {
    expect(state([...normal, { ...light, pain: true }])).toMatchObject({ nextWeightKg: 50, workingWeightKg: 50, lastHadPain: true });
  });
  it("an exercise only done in a deload is still new", () => {
    expect(state([light])).toBeNull();
  });
  it("no records and no 'beban naik' in the summary, no point in the chart", () => {
    const d = data([...normal, { ...light, kg: 60 }]);
    const s = d.sessions[2];
    const mine = d.logs.filter((l) => l.sessionId === s.id);
    const before = computeStates(d.sessions, d.logs, s.id);
    const after = computeStates(d.sessions, d.logs);
    expect(buildSummary(s, mine, before, after, at(14, 19))).toMatchObject({ setsDone: 2, prs: [], increases: [] });
    const plain = buildSummary({ ...s, deload: undefined }, mine, before, after, at(14, 19));
    expect([plain.prs.length, plain.increases.length]).toEqual([1, 1]);
    expect(progressByExercise(d.sessions, d.logs).get(bench)!.points).toHaveLength(2);
  });
});

describe("the rest of the coach does not contradict it", () => {
  it("no bonus sets while a deload explains the low volume", () => {
    const rows = [...weeks(4, [0, 2, 4])];
    const run = (deload: boolean) => {
      const d = data([...rows, { day: 28, deload }]);
      return bonusSets(buildPlan("pull", "normal", { exerciseSwaps: {}, restMultiplier: 1 }, {}, at(31)), trainingHistory(d.sessions, d.logs), at(31));
    };
    expect(run(false).length).toBeGreaterThan(0);
    expect(run(true)).toEqual([]);
  });
  it("a light session counts as that day trained, and missing sets are not chased", () => {
    const plan = buildPlan("pull", "normal", { exerciseSwaps: {}, restMultiplier: 1 }, {}, at(0), true);
    const sets = plan.flatMap((p) => Array.from({ length: p.sets }, () => ({ exerciseId: p.exerciseId, rir: "3+" as Rir })));
    expect(coverage({ dayType: "pull", at: at(0), sets, deload: true })).toBeGreaterThan(0.9);
    const hist = trainingHistory(...(Object.values(data(weeks(2))) as [Session[], SetLog[]]));
    for (let d = 14; d < 21; d++) expect(recommendDay(hist, at(d), { deload: true }).kind).not.toBe("volume");
  });
  it("weekly review: one message, pain first", () => {
    const start = at(42, 0);
    const now = at(49, 8);
    const review = (extra: Partial<Row>, status: "active" | "offered" | null) => {
      const d = data([...weeks(6), { day: 42, deload: true, ...extra }]);
      return weeklyReview(d.sessions, d.logs, start, now, null, undefined, status);
    };
    expect(review({}, null).tip).toMatchObject({ kind: "deload", text: expect.stringContaining("selesai") });
    expect(review({}, "active").tip?.text).toContain("lagi di minggu ringan");
    expect(review({ deload: false }, "offered").tip?.text).toContain("Home");
    expect(review({ pain: true }, "active")).toMatchObject({ pain: [bench], tip: { kind: "pain" } });
    expect(review({ deload: false }, null).tip?.kind).not.toBe("deload");
  });
  it("status for the review", () => {
    const d = data(weeks(6));
    expect(deloadStatus(d.sessions, d.logs, {}, at(42, 8))).toBe("offered");
    expect(deloadStatus(d.sessions, d.logs, startDeload(at(42, 8)), at(43))).toBe("active");
    expect(deloadStatus(d.sessions, d.logs, snoozeDeload(at(42, 8)), at(43))).toBeNull();
  });
});

describe("backup", () => {
  it("keeps the deload, and an old backup without it still imports", async () => {
    const d = data([{ day: 0 }, { day: 7, deload: true }]);
    await db.sessions.bulkPut(d.sessions);
    await saveSettings(startDeload(at(7, 8)));
    const text = JSON.stringify(await buildBackup());
    await Promise.all([db.sessions.clear(), db.settings.clear()]);
    await applyBackup(parseBackup(text).backup, "replace");
    expect((await db.sessions.get("s1"))?.deload).toBe(true);
    expect(isDeload(await getSettings(), at(8))).toBe(true);

    const old = { app: "gym-buddy", schemaVersion: 1, exportedAt: "x", data: { settings: { mascotName: "Mochi" }, sessions: data([{ day: 0 }]).sessions, setLogs: [] } };
    await applyBackup(parseBackup(JSON.stringify(old)).backup, "replace");
    const set = await getSettings();
    expect(isDeload(set, at(8))).toBe(false);
    expect((await db.sessions.toArray()).map((s) => s.deload)).toEqual([undefined]);
  });
});
