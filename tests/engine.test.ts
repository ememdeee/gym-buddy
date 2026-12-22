import { describe, expect, it } from "vitest";
import { buildPlan } from "../src/coach/plan";
import * as E from "../src/session/engine";
import type { Session } from "../src/db/types";

function newSession(): Session {
  const now = new Date(2026, 11, 21, 10);
  return {
    id: "s",
    dayType: "legs",
    recommendedDayType: "legs",
    routineVersion: 4,
    status: "in_progress",
    mode: "normal",
    startedAt: now.toISOString(),
    plan: buildPlan("legs", "normal", { exerciseSwaps: {}, restMultiplier: 1 }, {}, now),
    currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "warmup" },
  };
}

describe("session engine", () => {
  it("walks a full exercise: intro -> sets -> rests -> next intro", () => {
    let s = E.finishWarmup(newSession());
    expect(s.currentStep.phase).toBe("intro");
    s = E.setWeight(s, 60);
    let t = 1000;
    for (let set = 1; set <= 3; set++) {
      s = E.startSet(s, t);
      expect(s.currentStep.phase).toBe("running");
      s = E.finishWorkSet(s);
      const r = E.saveWorkSet(s, 8, "1-2", (t += 40_000));
      expect(r.log.setIndex).toBe(set);
      expect(r.log.recommendedWeightKg).toBeNull();
      expect(r.log.weightKg).toBe(60);
      s = r.session;
      expect(s.currentStep.phase).toBe("rest");
      if (set < 3) {
        expect(s.currentStep.restNext).toBe("ready");
        s = E.endRest(s, (t += 150_000), true);
        expect(s.currentStep.phase).toBe("ready");
      }
    }
    expect(s.currentStep.restNext).toBe("intro");
    expect(s.currentStep.itemIdx).toBe(1);
    s = E.endRest(s, t + 1, false);
    expect(s.currentStep.phase).toBe("intro");
    expect(E.currentItem(s).exerciseId).toBe("romanian-deadlift");
  });

  it("suggests a lighter weight after a grinder and applies it", () => {
    let s = E.setWeight(E.finishWarmup(newSession()), 60);
    s = E.finishWorkSet(E.startSet(s, 0));
    const r = E.saveWorkSet(s, 4, "0", 10_000);
    expect(r.session.currentStep.suggestion?.weightKg).toBe(55); // -10% rounded to the 5 kg step
    const applied = E.applySuggestion(r.session, 10_000);
    expect(E.currentItem(applied).currentKg).toBe(55);
  });

  it("a drop after a strong set offers extra rest in one tap", () => {
    let s = E.setWeight(E.finishWarmup(newSession()), 60);
    s = E.saveWorkSet(E.finishWorkSet(E.startSet(s, 0), 30_000), 10, "0", 35_000).session;
    s = E.saveWorkSet(E.finishWorkSet(E.startSet(E.endRest(s, 90_000, false), 90_000), 120_000), 4, "0", 125_000).session;
    expect(s.currentStep.suggestion?.addRestSec).toBe(60);
    expect(s.currentStep.suggestion?.text).toContain("60 dtk");
    const ends = s.currentStep.restEndsAt!;
    const applied = E.applySuggestion(s, 130_000);
    expect(applied.currentStep.restEndsAt).toBe(ends + 60_000);
    expect(E.currentItem(applied).currentKg).toBe(60);
    expect(applied.currentStep.suggestion).toBeUndefined();
  });

  it("skipSet moves on without a log, and past the last set to the next exercise", () => {
    let s = E.setWeight(E.finishWarmup(newSession()), 60);
    for (const n of [2, 3]) {
      s = E.skipSet(s, 0).session;
      expect(s.currentStep).toMatchObject({ setNo: n, phase: "ready", itemIdx: 0 });
    }
    expect(E.skipSet(s, 0).session.currentStep).toMatchObject({ itemIdx: 1, setNo: 1, phase: "intro" });
  });

  it("the rep target does not move when a weight is typed", () => {
    const s = E.setWeight(E.finishWarmup(newSession()), 10);
    const r = E.saveWorkSet(E.startSet(s, 0), 8, "1-2", 1);
    expect(r.log.targetRepMax).toBe(E.currentItem(s).repMax);
    expect(E.currentItem(s).repMax).toBe(10);
  });

  it("pain on set 2: logs it, stops the exercise and swaps to the alternative", () => {
    let s = E.setWeight(E.finishWarmup(newSession()), 60);
    s = E.saveWorkSet(E.finishWorkSet(E.startSet(s, 0)), 8, "1-2", 1).session;
    s = E.startSet(E.endRest(s, 2, false), 3);
    const r = E.reportPain(s, 3, { kind: "swap", altId: "hack-squat" }, {}, 4);
    expect(r.log?.pain).toBe(true);
    expect(r.log?.reps).toBe(3);
    expect(r.session.plan[0].painStopped).toBe(true);
    expect(r.session.plan[0].sets).toBe(2);
    expect(r.session.plan[1].exerciseId).toBe("hack-squat");
    expect(r.session.plan[1].sets).toBe(1);
    expect(r.session.currentStep.itemIdx).toBe(1);
    expect(r.session.currentStep.phase).toBe("intro");
  });

  it("skipping the last exercise finishes the session", () => {
    let s = E.finishWarmup(newSession());
    for (let i = 0; i < s.plan.length - 1; i++) s = E.skipCurrentExercise(s, 0).session;
    const r = E.skipCurrentExercise(s, 0);
    expect(r.done).toBe(true);
  });

  it("warm-up sets come first when the working weight is known", () => {
    let s = newSession();
    s.plan[0] = { ...s.plan[0], warmups: [{ weightKg: 30, reps: 8 }, { weightKg: 45, reps: 4 }], currentKg: 60 };
    s = E.finishWarmup(s);
    expect(E.inWarmup(s)).toBe(true);
    s = E.startSet(s, 0);
    const w = E.completeWarmupSet(s, 1);
    expect(w.log.isWarmup).toBe(true);
    expect(w.log.weightKg).toBe(30);
    s = E.skipWarmupSets(w.session);
    expect(E.inWarmup(s)).toBe(false);
    expect(s.currentStep.setNo).toBe(1);
  });
});
