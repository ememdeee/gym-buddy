import { describe, expect, it } from "vitest";
import { buildPlan, estimateMinutes, makePlanItem, repHint, warmupsFor, weightHint } from "../src/coach/plan";
import { computeState } from "../src/coach/progression";
import { getExercise } from "../src/data/exercises";

const settings = { exerciseSwaps: {}, restMultiplier: 1 };
const now = new Date(2026, 11, 18, 17);

describe("buildPlan", () => {
  it("new user: no fake weights, no warm-up sets", () => {
    const plan = buildPlan("push", "normal", settings, {}, now);
    expect(plan).toHaveLength(8);
    expect(plan.every((p) => p.recommendedKg === null && p.trend === "new")).toBe(true);
    expect(plan[0].warmups).toEqual([]);
  });

  it("known bench weight gives warm-ups at 50% and 75% (min bar)", () => {
    const st = computeState([{ sessionId: "a", date: new Date(2026, 11, 14).toISOString(), sets: [1, 2, 3].map((i) => ({ setIndex: i, weightKg: 60, reps: 8, rir: "1-2" as const, pain: false, targetRepMin: 6, targetRepMax: 10 })) }], getExercise("barbell-bench-press"));
    const plan = buildPlan("push", "normal", { ...settings, exerciseSwaps: { "dumbbell-bench-press": "barbell-bench-press" } }, { "barbell-bench-press": st }, now);
    expect(plan[0].recommendedKg).toBe(60);
    expect(plan[0].warmups).toEqual([{ weightKg: 30, reps: 8 }, { weightKg: 45, reps: 4 }]);
  });

  it("Push starts with Dumbbell Bench Press, Barbell Bench Press is its swap", () => {
    const plan = buildPlan("push", "normal", settings, {}, now);
    expect(plan[0].exerciseId).toBe("dumbbell-bench-press");
    expect(plan[0].alternatives).toEqual(["barbell-bench-press"]);
  });

  it("short mode: 4 exercises, fewer sets, shorter rest", () => {
    const plan = buildPlan("pull", "short", settings, {}, now);
    expect(plan.map((p) => p.exerciseId)).toEqual(["chest-supported-row", "lat-pulldown", "wide-grip-seated-cable-row", "reverse-pec-deck"]);
    expect(plan[1].sets).toBe(3);
    expect(plan[0].sets).toBe(2);
    expect(plan[0].restSec).toBe(90);
    expect(estimateMinutes(plan)).toBeLessThan(estimateMinutes(buildPlan("pull", "normal", settings, {}, now)));
  });

  it("default swaps replace the exercise and keep the original as an alternative", () => {
    const plan = buildPlan("pull", "normal", { ...settings, exerciseSwaps: { "chest-supported-row": "one-arm-dumbbell-row" } }, {}, now);
    expect(plan[0].exerciseId).toBe("one-arm-dumbbell-row");
    expect(plan[0].alternatives).toEqual(["chest-supported-row"]);
  });
});

describe("labels and rep hints", () => {
  const bench = getExercise("barbell-bench-press");

  it("says what to enter for a barbell and never rewrites a below-bar number", () => {
    expect(weightHint(null, bench)).toContain("bar (20 kg)");
    expect(weightHint(40, bench)).toContain("pelat 10 kg di tiap sisi");
    expect(weightHint(12.5, bench)).toContain("lebih ringan dari bar");
    expect(weightHint(12.5, getExercise("hammer-curl"))).toBeNull();
    expect(warmupsFor([[0.5, 8]], 12.5, bench)).toEqual([]);
  });

  it("prefill converts the reps when the weight changed", () => {
    const st = computeState([{ sessionId: "a", date: now.toISOString(), sets: [{ setIndex: 1, weightKg: 50, reps: 9, rir: "1-2", pain: false, targetRepMin: 6, targetRepMax: 10 }] }], bench);
    const it0 = makePlanItem("barbell-bench-press", { routineExerciseId: "barbell-bench-press", alternatives: [], sets: 3, repMin: 6, repMax: 10, restSec: 150 }, { "barbell-bench-press": st }, now);
    expect(repHint(st, it0, 1)).toMatchObject({ reps: 9, goal: expect.stringContaining("Coba 10") });
    expect(repHint(st, { ...it0, currentKg: 55 }, 1).reps).toBe(5);
    expect(repHint(st, { ...it0, currentKg: 15 }, 1).reps).toBe(6); // nonsense estimate -> bottom of the range
    expect(repHint(null, { ...it0, doneSets: [{ weightKg: 50, reps: 8, rir: "0", restSec: null, endedAt: 0 }] }, 2).reps).toBe(8);
  });

  it("a big jump lowers the shown bottom of the range", () => {
    const st = computeState([{ sessionId: "a", date: now.toISOString(), sets: [1, 2].map((i) => ({ setIndex: i, weightKg: 9, reps: 20, rir: "0" as const, pain: false, targetRepMin: 12, targetRepMax: 20 })) }], getExercise("dumbbell-lateral-raise"));
    const p = buildPlan("push", "normal", settings, { "dumbbell-lateral-raise": st }, now)[3];
    expect([p.currentKg, p.repMin, p.repMax]).toEqual([11.5, 9, 20]);
  });
});
