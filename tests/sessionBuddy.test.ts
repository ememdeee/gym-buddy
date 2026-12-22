import { describe, expect, it } from "vitest";
import { buildPlan } from "../src/coach/plan";
import { DEFAULT_SETTINGS } from "../src/db/db";
import type { Session, SetLog } from "../src/db/types";
import * as E from "../src/session/engine";
import { judgeSet, sessionBuddy, slotOf, weightKind } from "../src/mascot/sessionBuddy";
import { helloSituation } from "../src/mascot/homeBuddy";

const T = new Date(2026, 0, 5, 10).getTime();

function session(day: "push" | "legs" = "push"): Session {
  const plan = buildPlan(day, "normal", DEFAULT_SETTINGS, {}, new Date(T)).map((p) => ({ ...p, currentKg: 40, warmups: [] }));
  return {
    id: "s", dayType: day, recommendedDayType: day, routineVersion: 1, status: "in_progress", mode: "normal",
    startedAt: new Date(T).toISOString(), plan, currentStep: { itemIdx: 1, setNo: 1, warmupIdx: 0, phase: "ready" },
  };
}
const log = (p: Partial<SetLog>): SetLog => ({
  id: Math.random().toString(), sessionId: "s", exerciseId: "incline-dumbbell-press", setIndex: 1, isWarmup: false, recommendedWeightKg: 20, weightKg: 20,
  targetRepMin: 8, targetRepMax: 12, reps: 10, rir: "1-2", pain: false, workStartedAt: new Date(T).toISOString(), workEndedAt: new Date(T).toISOString(), restPlannedSec: 90, ...p,
});

describe("judgeSet", () => {
  it("reads the set from the real numbers", () => {
    expect(judgeSet(log({}))).toBe("good");
    expect(judgeSet(log({ reps: 12 }))).toBe("strong");
    expect(judgeSet(log({ reps: 12, rir: "0" }))).toBe("allOut");
    expect(judgeSet(log({ reps: 7, rir: "1-2" }))).toBe("tough");
    expect(judgeSet(log({ reps: 0, rir: "0" }))).toBe("tough");
    expect(judgeSet(log({ reps: 12, pain: true }))).toBe("pain");
  });

  it("does not cheer for going to failure where the coach warns about it", () => {
    expect(judgeSet(log({ exerciseId: "barbell-bench-press", rir: "0", reps: 12 }), [], 1)).toBe("logged");
  });

  it("calls a record only when it beats history and today", () => {
    expect(judgeSet(log({ reps: 12 }), [], 0)).toBe("strong"); // first time ever: nothing to beat
    expect(judgeSet(log({ reps: 11 }), [], 26)).toBe("record");
    expect(judgeSet(log({ reps: 11 }), [log({ reps: 11 })], 26)).toBe("good");
    expect(judgeSet(log({ exerciseId: "assisted-pull-up", reps: 11 }), [], 1)).toBe("good");
  });
});

describe("sessionBuddy", () => {
  it("keeps one line during ticks, and changes only at a few moments", () => {
    const s = E.startSet(session(), T);
    const keys = new Set<string>();
    for (let t = 0; t < 39_000; t += 250) keys.add(sessionBuddy({ s, now: T + t }).key);
    expect(keys.size).toBe(1);
    for (let t = 39_000; t < 400_000; t += 250) keys.add(sessionBuddy({ s, now: T + t }).key);
    expect(keys.size).toBe(4);
  });

  it("reacts to the set that was just logged, then rests, then gets ready", () => {
    const s = E.startSet(session(), T);
    const save = (reps: number, rir: "0" | "1-2" | "3+") => {
      const r = E.saveWorkSet(E.finishWorkSet(s, T + 30_000), reps, rir, T + 35_000);
      const last = { log: r.log, result: judgeSet(r.log) };
      return (ms: number) => sessionBuddy({ s: r.session, now: T + 35_000 + ms, last });
    };
    expect(save(3, "0")(1000)).toMatchObject({ say: "setTough", ctx: { reps: 3, set: 1 } });
    expect(save(30, "3+")(1000)).toMatchObject({ say: "setStrong", mood: "proud" });
    const at = save(10, "1-2");
    expect(at(10_000)).toMatchObject({ say: "rest", mood: "rest" });
    expect(at(50_000).say).toBe("restLong");
    const total = s.plan[1].restSec * 1000;
    expect(at(total - 5000).say).toBe("restEnding");
  });

  it("does not let an older action hide the reaction to a new set", () => {
    const r = E.saveWorkSet(E.finishWorkSet(E.startSet(session(), T), T + 1000), 10, "1-2", T + 2000);
    const last = { log: r.log, result: judgeSet(r.log) };
    const at = (t: number) => sessionBuddy({ s: r.session, now: T + 3000, last, moment: { kind: "restLess", key: "m", at: T + t } }).say;
    expect(at(500)).toBe("setGood");
    expect(at(2500)).toBe("restLess");
  });

  it("jumps when the rest runs out, but not when it was skipped", () => {
    const s = { ...session(), currentStep: { ...session().currentStep, setNo: 2, phase: "rest" as const, restNext: "ready" as const } };
    expect(sessionBuddy({ s: E.endRest(s, T, true), now: T + 100 })).toMatchObject({ mood: "alert", say: "restOver" });
    expect(sessionBuddy({ s: E.endRest(s, T, false), now: T + 100 }).say).toBe("setMiddle");
  });

  it("stays caring after pain, only on that intro", () => {
    const s = E.startSet(session(), T);
    const r = E.reportPain(s, 3, { kind: "skip" }, {}, T);
    const planChange = { kind: "pain" as const, key: "p", slot: slotOf(r.session) };
    expect(sessionBuddy({ s: r.session, now: T, planChange })).toMatchObject({ mood: "worried", say: "painAfter" });
    const next = E.skipCurrentExercise(r.session, T).session;
    expect(sessionBuddy({ s: next, now: T, planChange }).mood).not.toBe("worried");
  });

  it("knows which way the weight went", () => {
    expect(weightKind(20, 22.5, "incline-dumbbell-press")).toBe("weightUp");
    expect(weightKind(20, 17.5, "incline-dumbbell-press")).toBe("weightDown");
    expect(weightKind(20, 25, "assisted-pull-up")).toBe("weightSet");
    expect(weightKind(null, 20, "incline-dumbbell-press")).toBe("weightSet");
    expect(weightKind(2.5, 0, "incline-dumbbell-press")).toBe("weightSet");
  });
});

describe("Home greeting", () => {
  it("fits the time of day and days away", () => {
    const at = (h: number) => new Date(2026, 0, 10, h);
    expect(helloSituation(at(7), null)).toBe("helloMorning");
    expect(helloSituation(at(12), null)).toBe("helloNoon");
    expect(helloSituation(at(16), null)).toBe("helloAfternoon");
    expect(helloSituation(at(23), null)).toBe("helloNight");
    expect(helloSituation(at(1), null)).toBe("helloNight");
    expect(helloSituation(at(7), new Date(2026, 0, 1))).toBe("comeback");
    expect(helloSituation(at(7), new Date(2026, 0, 8))).toBe("helloMorning");
  });
});
