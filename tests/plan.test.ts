import { describe, expect, it } from "vitest";
import { buildPlan, estimateMinutes } from "../src/coach/plan";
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
