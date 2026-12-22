import { describe, expect, it } from "vitest";
import { getExercise } from "../src/data/exercises";
import { applyLayoff, computeState, effectiveRepMax, lighterWeight, midSessionAdvice, predictReps, roundTo, type DoneSet, type ExerciseSessionLog, type WorkSet } from "../src/coach/progression";
import type { Rir } from "../src/data/types";

const bench = getExercise("barbell-bench-press");
const lateral = getExercise("dumbbell-lateral-raise");
const assisted = getExercise("assisted-pull-up");

function session(day: number, weight: number, reps: number[], rir: Rir = "1-2", min = 6, max = 10, pain = false): ExerciseSessionLog {
  const sets: WorkSet[] = reps.map((r, i) => ({ setIndex: i + 1, weightKg: weight, reps: r, rir, pain: pain && i === reps.length - 1, targetRepMin: min, targetRepMax: max }));
  return { sessionId: `s${day}`, date: new Date(2026, 11, day, 18).toISOString(), sets };
}

const mixed = (day: number, rows: [number, number, Rir][], min: number, max: number): ExerciseSessionLog => ({
  sessionId: `m${day}`,
  date: new Date(2026, 11, day, 18).toISOString(),
  sets: rows.map(([weightKg, reps, rir], i) => ({ setIndex: i + 1, weightKg, reps, rir, pain: false, targetRepMin: min, targetRepMax: max })),
});

describe("double progression (plan 9.7 example)", () => {
  it("follows the bench press table", () => {
    const h: ExerciseSessionLog[] = [];
    const next = () => computeState(h, bench)!;
    h.push(session(1, 50, [10, 9, 8]));
    expect(next().nextWeightKg).toBe(50);
    h.push(session(3, 50, [10, 10, 10]));
    expect(next().nextWeightKg).toBe(52.5);
    // Set 1 fine, set 3 tired: not a failure
    h.push(session(5, 52.5, [8, 7, 5]));
    expect(next().nextWeightKg).toBe(52.5);
    expect(next().failStreak).toBe(0);
    expect(next().reason).toMatch(/set 3 tinggal 5.*istirahat/);
    h.push(session(7, 52.5, [5, 5, 4], "0"));
    expect(next().nextWeightKg).toBe(52.5);
    expect(next().failStreak).toBe(1);
    h.push(session(9, 52.5, [5, 4, 4], "0"));
    expect(next().nextWeightKg).toBe(47.5);
    expect(next().failStreak).toBe(0);
  });

  it("all sets at the top with 3+ in reserve -> two steps, capped at +10%", () => {
    expect(computeState([session(1, 50, [10, 10, 10], "3+")], bench)!.nextWeightKg).toBe(55);
    // 20 kg: 10% = 2 kg, so only one 2.5 step
    expect(computeState([session(1, 20, [10, 10, 10], "3+")], bench)!.nextWeightKg).toBe(22.5);
  });

  it("steps from the weight actually used", () => {
    const incline = getExercise("incline-dumbbell-press");
    expect(computeState([session(1, 30, [12, 12, 12], "1-2", 8, 12)], incline)!.nextWeightKg).toBe(32.5);
    expect(computeState([session(1, 31, [12, 12, 12], "1-2", 8, 12)], incline)!.nextWeightKg).toBe(33.5);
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
    expect(s.lastSets[2]).toEqual({ weightKg: 50, reps: 9, rir: "1-2" });
  });
});

describe("helpers", () => {
  it("rounds to the equipment step", () => {
    expect(roundTo(47.3, 2.5)).toBe(47.5);
    expect(roundTo(13, 2)).toBe(14);
    expect(roundTo(56.25 * 0.9, 2.5)).toBe(50);
  });

  it("raises the top of the range just enough for the next step", () => {
    expect(effectiveRepMax(12, 15, 30, getExercise("leg-extension"))).toBe(19);
    expect(effectiveRepMax(6, 10, 60, bench)).toBe(10);
    expect(effectiveRepMax(12, 20, 6, lateral)).toBe(20);
    expect(effectiveRepMax(6, 10, null, bench)).toBe(10);
    expect(effectiveRepMax(8, 12, 12, getExercise("incline-dumbbell-press"))).toBe(15);
    expect(effectiveRepMax(8, 12, 30, assisted)).toBe(12);
  });

  it("a lighter weight only when it brings the reps closer", () => {
    expect(lighterWeight(50, 4, 6, 10, bench)).toBe(45);
    expect(lighterWeight(9, 9, 12, 20, lateral)).toBeNull(); // 6.5 kg would be far too light
    expect(lighterWeight(20, 3, 6, 10, bench)).toBeNull(); // never below the empty bar
  });

  it("lighter start after a long break", () => {
    const s = computeState([session(1, 50, [10, 9, 8])], bench)!;
    expect(applyLayoff(s, new Date(2026, 11, 10), bench).weightKg).toBe(50);
    expect(applyLayoff(s, new Date(2026, 11, 20), bench).weightKg).toBe(45);
    expect(applyLayoff(s, new Date(2027, 0, 15), bench).weightKg).toBe(40);
  });

  it("long break on light dumbbells: no 30% cut, but no increase either", () => {
    const s = computeState([session(1, 9, [20, 20, 20], "1-2", 12, 20)], lateral)!;
    expect(s.nextWeightKg).toBe(11.5);
    expect(applyLayoff(s, new Date(2026, 11, 20), lateral)).toMatchObject({ weightKg: 9 });
  });
});

const S = (weightKg: number, reps: number, rir: Rir, restSec: number | null = null): DoneSet => ({ weightKg, reps, rir, restSec });

describe("mid-session advice (plan 9.3)", () => {
  const b = { totalSets: 3, repMin: 6, repMax: 10, ex: bench };
  it("too light: any set with 3+ left, asked once per weight", () => {
    expect(midSessionAdvice({ ...b, sets: [S(50, 10, "3+")] })?.weightKg).toBe(52.5);
    expect(midSessionAdvice({ ...b, sets: [S(50, 10, "3+"), S(50, 10, "3+", 150)] })).toBeNull();
    const pec = getExercise("pec-deck");
    expect(midSessionAdvice({ totalSets: 3, repMin: 12, repMax: 15, ex: pec, sets: [S(35, 15, "3+"), S(40, 15, "3+", 60)] })?.weightKg).toBe(45);
  });
  it("too heavy from set 1: lower", () => {
    const a = midSessionAdvice({ ...b, sets: [S(50, 4, "0")] })!;
    expect(a.weightKg).toBe(45);
    expect(a.addRestSec).toBeUndefined();
  });
  it("strong first set, then a drop: more rest, same weight", () => {
    const rope = getExercise("triceps-rope-pushdown");
    const a = midSessionAdvice({ totalSets: 3, repMin: 10, repMax: 15, ex: rope, sets: [S(25, 13, "0"), S(25, 8, "0", 62)] })!;
    expect(a.addRestSec).toBe(60);
    expect(a.weightKg).toBeUndefined();
    expect(a.text).toContain("62 dtk");
    const l = midSessionAdvice({ totalSets: 4, repMin: 12, repMax: 20, ex: lateral, sets: [S(9, 19, "0"), S(9, 15, "0", 85), S(9, 9, "0", 95)] })!;
    expect(l.addRestSec).toBe(60);
  });
  it("missed twice in a row: lower if it helps, else stay", () => {
    const rope = getExercise("triceps-rope-pushdown");
    expect(midSessionAdvice({ totalSets: 4, repMin: 10, repMax: 15, ex: rope, sets: [S(25, 13, "0"), S(25, 8, "0", 60), S(25, 7, "0", 120)] })?.weightKg).toBe(22.5);
    const l = midSessionAdvice({ totalSets: 4, repMin: 12, repMax: 20, ex: lateral, sets: [S(9, 19, "0"), S(9, 9, "0", 60), S(9, 9, "0", 120)] })!;
    expect(l.weightKg).toBeUndefined();
    expect(l.addRestSec).toBeUndefined();
  });
  it("went up mid-session and failed: that weight is too heavy", () => {
    expect(midSessionAdvice({ ...b, sets: [S(50, 10, "3+"), S(55, 4, "0", 150)] })?.weightKg).toBe(50);
  });
  it("assisted machine: lower means more help", () => {
    expect(midSessionAdvice({ totalSets: 3, repMin: 8, repMax: 12, ex: assisted, sets: [S(30, 5, "0")] })?.weightKg).toBe(35);
  });
  it("nothing on the last set, a normal set, or 0 reps", () => {
    expect(midSessionAdvice({ ...b, totalSets: 1, sets: [S(50, 4, "0")] })).toBeNull();
    expect(midSessionAdvice({ ...b, sets: [S(50, 8, "1-2")] })).toBeNull();
    expect(midSessionAdvice({ ...b, sets: [S(50, 0, "0")] })).toBeNull();
  });
});

describe("next session: rep estimate and evidence", () => {
  const incline = getExercise("incline-dumbbell-press");
  const pec = getExercise("pec-deck");

  it("clear 3+ raises even when an old log asked for 20 reps", () => {
    expect(computeState([mixed(1, [[35, 15, "3+"], [40, 15, "3+"]], 12, 20)], pec)!.nextWeightKg).toBe(45);
  });

  it("no jump when the estimate falls below the range", () => {
    const s = computeState([mixed(1, [[14, 12, "1-2"], [14, 12, "0"], [14, 12, "0"]], 8, 12)], incline)!;
    expect(s.nextWeightKg).toBe(14);
    expect(s.reason).toContain("Kejar 15 rep");
    expect(predictReps(30, 12, 35, incline)).toBe(6); // no float noise
    const b = computeState([mixed(1, [[25, 10, "1-2"], [25, 10, "0"]], 6, 10)], bench)!;
    expect(b.nextWeightKg).toBe(27.5);
    expect(computeState([mixed(1, [[20, 10, "1-2"], [20, 10, "0"]], 6, 10)], bench)!.nextWeightKg).toBe(20);
  });

  it("dumbbell bench: 2.5 kg per hand is a big step, so reps come first", () => {
    const db = getExercise("dumbbell-bench-press");
    const s = computeState([mixed(1, [[14, 10, "1-2"], [14, 10, "0"]], 6, 10)], db)!;
    expect(s.nextWeightKg).toBe(14);
    expect(s.reason).toContain("Kejar 13 rep");
    expect(computeState([mixed(1, [[14, 13, "1-2"], [14, 13, "0"]], 6, 13)], db)!.nextWeightKg).toBe(16.5);
  });

  it("big unavoidable jump: goes up with a realistic lower target, not counted as failing", () => {
    const h = [session(1, 9, [20, 20, 20], "0", 12, 20)];
    let s = computeState(h, lateral)!;
    expect(s.nextWeightKg).toBe(11.5);
    expect(s.easeMin).toBe(9);
    h.push(session(4, 11.5, [10, 9, 9], "0", 9, 20));
    s = computeState(h, lateral)!;
    expect(s.failStreak).toBe(0);
    expect(s.nextWeightKg).toBe(11.5);
    expect(s.easeMin).toBe(9);
  });

  it("a mid-session drop makes the lighter weight the working weight", () => {
    const s = computeState([session(1, 50, [9, 9, 8]), mixed(4, [[55, 4, "0"], [50, 8, "1-2"], [50, 7, "0"]], 6, 10)], bench)!;
    expect(s.workingWeightKg).toBe(50);
    expect(s.reason).toContain("55 kg masih kelebihan");
  });

  it("plateau: three sessions without more reps -> a step back", () => {
    const h = [session(1, 60, [8, 7, 7]), session(4, 60, [8, 7, 7])];
    expect(computeState(h, bench)!.nextWeightKg).toBe(60);
    h.push(session(7, 60, [7, 7, 7]));
    const s = computeState(h, bench)!;
    expect(s.nextWeightKg).toBe(55);
    expect(s.reason).toContain("3 sesi");
  });

  it("pain two sessions in a row lowers, also on the assisted machine", () => {
    const h = [session(1, 50, [8, 8], "1-2", 6, 10, true), session(4, 50, [8, 8], "1-2", 6, 10, true)];
    expect(computeState(h, bench)!.nextWeightKg).toBe(45);
    const a = [session(1, 30, [8, 8], "1-2", 8, 12, true), session(4, 30, [8, 8], "1-2", 8, 12, true)];
    expect(computeState(a, assisted)!.nextWeightKg).toBe(35);
  });

  it("ignores 0-rep sets; below-bar weights never count as a record", () => {
    const s = computeState([mixed(1, [[9, 19, "0"], [9, 14, "0"], [9, 0, "0"]], 12, 20)], lateral)!;
    expect(Object.keys(s.lastSets)).toEqual(["1", "2"]);
    expect(computeState([session(1, 10, [9, 7])], bench)!.bestE1rmKg).toBe(0);
  });
});
