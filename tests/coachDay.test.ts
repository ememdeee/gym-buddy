import { describe, expect, it } from "vitest";
import { recommendDay, type DayHistoryItem } from "../src/coach/recommendDay";
import { trainingHistory } from "../src/coach/history";
import { applyBonus, bonusSets, coverage, fullBodyFit, hoursLeft, muscleStatus, recoveryHours, sessionsPerWeek, setsBetween, setsInLastDays, type DoneSet } from "../src/coach/volume";
import { buildPlan } from "../src/coach/plan";
import { ROUTINES } from "../src/data/routines";
import type { DayType, Rir } from "../src/data/types";
import type { Session, SetLog } from "../src/db/types";

// Synthetic data only. Monday 14 Dec 2026.
const at = (d: number, h = 18) => new Date(2026, 11, d, h, 0);

/** Sets of a recipe, optionally without some exercises. */
const recipe = (day: DayType, o: { skip?: string[]; rir?: Rir; max?: number } = {}): DoneSet[] =>
  ROUTINES[day].items
    .filter((i) => !o.skip?.includes(i.exerciseId))
    .flatMap((i) => Array.from({ length: i.sets }, () => ({ exerciseId: i.exerciseId, rir: o.rir ?? ("1-2" as Rir) })))
    .slice(0, o.max);
const s = (dayType: DayType, date: Date, sets = recipe(dayType), valid = true): DayHistoryItem => ({ dayType, at: date, sets, valid });

const CHEST = ["dumbbell-bench-press", "incline-dumbbell-press", "pec-deck"];

/** Train every `gapDays` (repeating list) and always follow the coach. */
function follow(gaps: number[], sessions: number, start: DayHistoryItem[] = []): { hist: DayHistoryItem[]; rests: number } {
  const hist = [...start];
  let t = at(1);
  let rests = 0;
  for (let i = 0; hist.length < sessions && i < 500; i++) {
    const r = recommendDay(hist, t);
    if (r.rest) rests++;
    else hist.push(s(r.dayType, t));
    t = new Date(t);
    t.setDate(t.getDate() + (r.rest ? 1 : gaps[i % gaps.length]));
  }
  return { hist, rests };
}

describe("sparse data", () => {
  it("one Push session, Pull never trained -> Pull, not Legs", () => {
    const r = recommendDay([s("push", at(14))], at(15));
    expect(r.dayType).toBe("pull");
    expect(r.reason).toBe("Upper back prioritasmu, dan belum dilatih minggu ini.");
    expect(r.rest).toBe(false);
  });
  it("after that Pull, the never trained Legs goes before a second Push", () => {
    expect(recommendDay([s("push", at(14)), s("pull", at(15))], at(17)).dayType).toBe("legs");
  });
  it("a first Leg Day also leads to Pull", () => {
    expect(recommendDay([s("legs", at(14))], at(16))).toMatchObject({ dayType: "pull", kind: "balance" });
  });
  it("only a session stopped after 2 sets -> still a fresh start from Pull", () => {
    const r = recommendDay([s("legs", at(14), recipe("legs", { max: 2 }), false)], at(15));
    expect(r).toMatchObject({ dayType: "pull", kind: "first" });
  });
});

describe("skipped exercises and half sessions", () => {
  it("a Pull stopped after 3 sets does not count as Pull done", () => {
    const hist = [s("push", at(14)), s("pull", at(15), recipe("pull", { max: 3 }), false)];
    const r = recommendDay(hist, at(16));
    expect(r).toMatchObject({ dayType: "pull", kind: "unfinished", reason: "Pull terakhir belum tuntas, kita lanjutkan." });
  });
  it("skipping all chest work leaves chest at 0 sets and ready the next day", () => {
    const hist = [s("push", at(14), recipe("push", { skip: CHEST }))];
    const chest = muscleStatus(hist, at(15)).find((m) => m.muscle === "chest")!;
    expect(chest).toMatchObject({ sets: 0, target: 10, hoursLeft: 0 });
  });
  it("skipped chest brings Push forward over a full Push", () => {
    // Legs is two days older than Push, so with a full Push the coach says Legs.
    const week = (push: DoneSet[]) => [s("legs", at(12)), s("pull", at(13)), s("push", at(14), push), s("pull", at(16))];
    expect(recommendDay(week(recipe("push")), at(17)).dayType).toBe("legs");
    const share = coverage(s("push", at(14), recipe("push", { max: 6 })));
    expect(share).toBeLessThan(0.35);
    expect(recommendDay(week(recipe("push", { max: 6 })), at(17)).dayType).toBe("push");
  });
  it("the short version of each day counts as trained", () => {
    for (const d of ["pull", "push", "legs"] as DayType[]) {
      const sets = buildPlan(d, "short", { exerciseSwaps: {}, restMultiplier: 1 }, {}, at(14)).flatMap((p) => Array.from({ length: p.sets }, () => ({ exerciseId: p.exerciseId, rir: "1-2" as Rir })));
      expect(coverage(s(d, at(14), sets))).toBeGreaterThanOrEqual(0.35);
    }
  });
});

describe("volume", () => {
  it("main muscle counts 1, helpers 0.5, painful sets 0", () => {
    const sets: DoneSet[] = [
      { exerciseId: "barbell-bench-press", rir: "1-2" },
      { exerciseId: "barbell-bench-press", rir: "1-2" },
      { exerciseId: "barbell-bench-press", rir: null, pain: true },
      { exerciseId: "no-longer-exists", rir: "0" },
    ];
    expect(setsInLastDays([s("push", at(14), sets)], at(15), 7)).toEqual({ chest: 2, triceps: 1, frontDelts: 1 });
  });
  it("face pulls on Push Day count for upper back, sets older than 7 days do not", () => {
    const hist = [s("pull", at(5)), s("push", at(14))];
    expect(setsInLastDays(hist, at(15), 7).upperBack).toBe(2);
  });
  it("counts any window: start included, end not", () => {
    const bench = (d: Date) => s("push", d, [{ exerciseId: "barbell-bench-press", rir: "1-2" }]);
    const hist = [bench(at(13, 23)), bench(at(14, 0)), bench(at(20, 23)), bench(at(21, 0))];
    expect(setsBetween(hist, at(14, 0), at(21, 0)).chest).toBe(2);
  });
  it("one full round gives upper back its 14 sets", () => {
    const hist = [s("pull", at(14)), s("push", at(15)), s("legs", at(17))];
    const st = Object.fromEntries(muscleStatus(hist, at(18)).map((m) => [m.muscle, m.sets]));
    expect(st).toMatchObject({ upperBack: 16, chest: 8, quads: 8, sideDelts: 5, calves: 3 });
  });
});

describe("recovery", () => {
  it("depends on set count, effort and muscle size", () => {
    expect(Math.round(recoveryHours(2, "chest"))).toBe(17);
    expect(Math.round(recoveryHours(8, "chest"))).toBe(47);
    expect(recoveryHours(14, "upperBack")).toBeLessThan(72);
    expect(recoveryHours(5, "biceps")).toBeLessThan(recoveryHours(5, "quads"));
    const left = (rir: Rir) => hoursLeft([s("push", at(14), recipe("push", { rir }))], at(15)).chest!;
    expect(left("0")).toBeGreaterThan(left("1-2"));
    expect(left("1-2")).toBeGreaterThan(left("3+"));
  });
  it("an easy Push is ready sooner than an all-out one", () => {
    const now = at(16, 0);
    const r = (rir: Rir) => recommendDay([s("pull", at(10)), s("legs", at(13)), s("push", at(14, 10), recipe("push", { rir }))], now);
    expect(hoursLeft([s("push", at(14, 10), recipe("push", { rir: "3+" }))], now).chest ?? 0).toBeLessThan(8);
    expect(hoursLeft([s("push", at(14, 10), recipe("push", { rir: "0" }))], now).chest).toBeGreaterThan(8);
    expect(r("0").dayType).toBe("pull");
  });
  it("training a tired muscle again adds to the wait", () => {
    const once = hoursLeft([s("push", at(15))], at(16)).chest!;
    const twice = hoursLeft([s("push", at(14)), s("push", at(15))], at(16)).chest!;
    expect(twice).toBeGreaterThan(once);
  });
  it("2 sets of face pulls on Push Day do not block Pull", () => {
    expect(recommendDay([s("push", at(14, 8))], at(14, 19)).dayType).toBe("pull");
  });
});

describe("twice a day and rest", () => {
  it("Pull in the morning -> Push in the evening", () => {
    const r = recommendDay([s("legs", at(12)), s("push", at(11)), s("pull", at(14, 7))], at(14, 18));
    expect(r).toMatchObject({ dayType: "push", reason: "Pull tadi, sekarang giliran Push." });
  });
  it("all three days within 37 hours -> rest", () => {
    const r = recommendDay([s("push", at(13)), s("legs", at(14, 7)), s("pull", at(14, 19))], at(15, 7));
    expect(r).toMatchObject({ dayType: "push", kind: "allRecovering", rest: true });
  });
  it("6 days in a row -> rest, and training again after it", () => {
    const { hist, rests } = follow([1], 12);
    expect(rests).toBeGreaterThanOrEqual(1);
    const six = hist.slice(0, 6);
    expect(recommendDay(six, at(7))).toMatchObject({ kind: "restStreak", rest: true });
    expect(recommendDay(six, at(8))).toMatchObject({ rest: false, dayType: "pull" });
  });
});

describe("long breaks", () => {
  it("7+ days off -> from Pull again, 6 days -> just continue", () => {
    const hist = [s("legs", at(3)), s("pull", at(5)), s("push", at(7))];
    expect(recommendDay(hist, at(14))).toMatchObject({ kind: "reset", dayType: "pull" });
    expect(recommendDay(hist, at(13)).dayType).toBe("legs");
  });
  it("two months off -> from Pull", () => {
    expect(recommendDay([s("pull", new Date(2026, 9, 1)), s("push", new Date(2026, 9, 3))], at(14))).toMatchObject({ kind: "reset", dayType: "pull" });
  });
});

describe("following the coach for a long time", () => {
  for (const gaps of [[1], [2], [3], [2, 2, 3], [4], [6], [7], [10], [1, 1, 5]]) {
    it(`every ${gaps.join("/")} days: no day is forgotten, Pull never has the least`, () => {
      const { hist } = follow(gaps, 30);
      const n = (d: DayType) => hist.filter((x) => x.dayType === d).length;
      expect(hist).toHaveLength(30);
      expect(Math.min(n("push"), n("legs"))).toBeGreaterThanOrEqual(8);
      expect(n("pull")).toBeGreaterThanOrEqual(Math.max(n("push"), n("legs")));
    });
  }
});

describe("bonus sets", () => {
  const plan = (d: DayType) => buildPlan(d, "normal", { exerciseSwaps: {}, restMultiplier: 1 }, {}, at(28));
  const { hist } = follow([2, 2, 3], 12); // 3 a week, from 1 Dec
  const now = new Date(hist[11].at.getTime() + 2 * 86_400_000);

  it("3 sessions a week: small muscles under target get +1, max 1 per exercise and 4 per session", () => {
    const p = plan("push");
    const b = bonusSets(p, hist, now);
    expect(b.map((x) => x.muscle)).toContain("sideDelts");
    expect(b.length).toBeLessThanOrEqual(4);
    expect(new Set(b.map((x) => x.index)).size).toBe(b.length);
    const lateral = applyBonus(p, b)[3];
    expect(lateral).toMatchObject({ exerciseId: "dumbbell-lateral-raise", sets: 5, bonusSets: 1 });
    expect(p[3].sets).toBe(4); // the original plan is untouched
  });
  it("never on compound lifts", () => {
    for (const d of ["pull", "push", "legs"] as DayType[]) for (const b of bonusSets(plan(d), hist, now)) expect(b.index).toBeGreaterThan(2);
  });
  it("none with less than 2 weeks of data, at 5+ sessions a week, or after a week off", () => {
    expect(bonusSets(plan("push"), [], now)).toEqual([]);
    expect(bonusSets(plan("push"), [s("push", at(14))], at(16))).toEqual([]);
    const daily = follow([1], 24).hist;
    const end = new Date(daily[23].at.getTime() + 86_400_000);
    expect(sessionsPerWeek(daily, end)).toBeGreaterThanOrEqual(5);
    expect(bonusSets(plan("push"), daily, end)).toEqual([]);
    expect(bonusSets(plan("push"), hist, new Date(now.getTime() + 7 * 86_400_000))).toEqual([]);
  });
});

describe("full body assessment", () => {
  it("needs 6 weeks of steady data at 3 a week or less", () => {
    const slow = follow([2, 2, 3], 21).hist; // 7 weeks
    const end = (h: DayHistoryItem[]) => new Date(h[h.length - 1].at.getTime() + 86_400_000);
    expect(fullBodyFit(slow, end(slow))).toBeCloseTo(3, 0);
    expect(fullBodyFit(slow.slice(0, 9), end(slow.slice(0, 9)))).toBeNull();
    expect(fullBodyFit([s("push", at(14))], at(15))).toBeNull();
    const fast = follow([1], 45).hist;
    expect(fullBodyFit(fast, end(fast))).toBeNull();
    const old = [s("push", at(1)), s("pull", at(3))];
    expect(fullBodyFit(old, new Date(2027, 2, 1))).toBeNull();
  });
});

describe("trainingHistory", () => {
  const session = (id: string, status: Session["status"], day: DayType = "push"): Session => ({
    id, dayType: day, recommendedDayType: day, routineVersion: 5, status, mode: "normal", startedAt: at(14).toISOString(),
    plan: [{ exerciseId: "barbell-bench-press", sets: 10 }] as Session["plan"], currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" },
  });
  const log = (sessionId: string, i: number, p: Partial<SetLog> = {}) =>
    ({ id: `${sessionId}${i}`, sessionId, exerciseId: "barbell-bench-press", setIndex: i, isWarmup: false, reps: 8, rir: "1-2", pain: false, ...p }) as SetLog;

  it("uses the sets that were done, without warm-ups and empty sets", () => {
    const h = trainingHistory([session("a", "abandoned")], [log("a", 1), log("a", 2, { isWarmup: true }), log("a", 3, { reps: 0 })]);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ valid: false, sets: [{ exerciseId: "barbell-bench-press", rir: "1-2", pain: false }] });
  });
  it("drops sessions without any set, but trusts a completed one", () => {
    const h = trainingHistory([session("a", "abandoned"), session("b", "completed")], []);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ valid: true, sets: undefined });
  });
});
