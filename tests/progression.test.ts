import { describe, expect, it } from "vitest";
import { getExercise } from "../src/data/exercises";
import { applyLayoff, computeState, effectiveRepMax, midSessionSuggestion, roundTo, type ExerciseSessionLog, type WorkSet } from "../src/coach/progression";
import type { Rir } from "../src/data/types";

const bench = getExercise("barbell-bench-press");
const lateral = getExercise("dumbbell-lateral-raise");
const assisted = getExercise("assisted-pull-up");

function session(day: number, weight: number, reps: number[], rir: Rir = "1-2", min = 6, max = 10, pain = false): ExerciseSessionLog {
  const sets: WorkSet[] = reps.map((r, i) => ({ setIndex: i + 1, weightKg: weight, reps: r, rir, pain: pain && i === reps.length - 1, targetRepMin: min, targetRepMax: max }));
  return { sessionId: `s${day}`, date: new Date(2026, 11, day, 18).toISOString(), sets };
}

describe("double progression (plan 9.7 example)", () => {
  it("follows the bench press table", () => {
    const h: ExerciseSessionLog[] = [];
    h.push(session(1, 50, [10, 9, 8]));
    expect(computeState(h, bench)!.nextWeightKg).toBe(50);
    h.push(session(3, 50, [10, 10, 10]));
    expect(computeState(h, bench)!.nextWeightKg).toBe(52.5);
    h.push(session(5, 52.5, [8, 7, 5]));
    let s = computeState(h, bench)!;
    expect(s.nextWeightKg).toBe(52.5);
    expect(s.failStreak).toBe(1);
    h.push(session(7, 52.5, [8, 6, 5]));
    s = computeState(h, bench)!;
    expect(s.nextWeightKg).toBe(47.5);
    expect(s.failStreak).toBe(0);
    h.push(session(9, 47.5, [10, 10, 9]));
    expect(computeState(h, bench)!.nextWeightKg).toBe(47.5);
  });

  it("all sets at the top with 3+ in reserve -> two steps, capped at +10%", () => {
    expect(computeState([session(1, 50, [10, 10, 10], "3+")], bench)!.nextWeightKg).toBe(55);
    // 20 kg: 10% = 2 kg, so only one 2.5 step
    expect(computeState([session(1, 20, [10, 10, 10], "3+")], bench)!.nextWeightKg).toBe(22.5);
  });

  it("steps from the weight actually used (15 kg dumbbells + 2.5 kg = 17.5)", () => {
    const incline = getExercise("incline-dumbbell-press");
    expect(computeState([session(1, 15, [12, 12, 12], "1-2", 8, 12)], incline)!.nextWeightKg).toBe(17.5);
    // A weight off the grid still steps from what was used
    expect(computeState([session(1, 16, [12, 12, 12], "1-2", 8, 12)], incline)!.nextWeightKg).toBe(18.5);
  });

  it("pain never raises the weight", () => {
    expect(computeState([session(1, 50, [10, 10, 10], "1-2", 6, 10, true)], bench)!.nextWeightKg).toBe(50);
  });

  it("middle of the range keeps the weight and resets the fail streak", () => {
    const s = computeState([session(1, 50, [8, 7, 5]), session(3, 50, [9, 8, 7])], bench)!;
    expect(s.nextWeightKg).toBe(50);
    expect(s.failStreak).toBe(0);
  });

  it("first session with mixed weights uses the heaviest set that reached repMin", () => {
    const log: ExerciseSessionLog = {
      sessionId: "a",
      date: new Date(2026, 11, 1).toISOString(),
      sets: [
        { setIndex: 1, weightKg: 40, reps: 10, rir: "3+", pain: false, targetRepMin: 6, targetRepMax: 10 },
        { setIndex: 2, weightKg: 50, reps: 7, rir: "1-2", pain: false, targetRepMin: 6, targetRepMax: 10 },
        { setIndex: 3, weightKg: 55, reps: 4, rir: "0", pain: false, targetRepMin: 6, targetRepMax: 10 },
      ],
    };
    const s = computeState([log], bench)!;
    expect(s.workingWeightKg).toBe(50);
    expect(s.nextWeightKg).toBe(50);
  });

  it("assisted machine: going up means less help", () => {
    const s = computeState([session(1, 30, [12, 12, 12, 12], "1-2", 8, 12)], assisted)!;
    expect(s.nextWeightKg).toBe(25);
  });

  it("remembers reps per set for the prefill", () => {
    const s = computeState([session(1, 50, [10, 9, 8])], bench)!;
    expect(s.lastReps).toEqual({ 1: 10, 2: 9, 3: 8 });
  });
});

describe("helpers", () => {
  it("rounds to the equipment step", () => {
    expect(roundTo(47.3, 2.5)).toBe(47.5);
    expect(roundTo(13, 2)).toBe(14);
    expect(roundTo(56.25 * 0.9, 2.5)).toBe(50);
  });

  it("raises the top of the range to 20 when one step is > 10%", () => {
    expect(effectiveRepMax(15, 30, getExercise("leg-extension"))).toBe(20);
    expect(effectiveRepMax(10, 60, bench)).toBe(10);
    expect(effectiveRepMax(20, 6, lateral)).toBe(20);
    expect(effectiveRepMax(12, null, bench)).toBe(12);
    expect(effectiveRepMax(12, 30, getExercise("chest-supported-row"))).toBe(12);
  });

  it("lighter start after a long break", () => {
    const s = computeState([session(1, 50, [10, 9, 8])], bench)!;
    expect(applyLayoff(s, new Date(2026, 11, 10), bench).weightKg).toBe(50);
    expect(applyLayoff(s, new Date(2026, 11, 20), bench).weightKg).toBe(45);
    expect(applyLayoff(s, new Date(2027, 0, 15), bench).weightKg).toBe(40);
  });
});

describe("mid-session suggestions (plan 9.3)", () => {
  const base = { totalSets: 3, repMin: 6, repMax: 10, weightKg: 50, ex: bench };
  it("too light after set 1", () => {
    expect(midSessionSuggestion({ ...base, setNo: 1, reps: 11, rir: "3+" })?.weightKg).toBe(52.5);
  });
  it("too heavy", () => {
    expect(midSessionSuggestion({ ...base, setNo: 2, reps: 4, rir: "0" })?.weightKg).toBe(45);
  });
  it("nothing on the last set or a normal set", () => {
    expect(midSessionSuggestion({ ...base, setNo: 3, reps: 4, rir: "0" })).toBeNull();
    expect(midSessionSuggestion({ ...base, setNo: 1, reps: 8, rir: "1-2" })).toBeNull();
  });
});
