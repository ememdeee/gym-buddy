import { describe, expect, it } from "vitest";
import { buildProgress, isStuck, canJudgeStuck, progressByExercise } from "../src/coach/progress";
import type { ExerciseSessionLog } from "../src/coach/progression";
import { niceTicks } from "../src/components/ProgressChart";
import { EXERCISES } from "../src/data/exercises";
import type { Session, SetLog } from "../src/db/types";

const bench = EXERCISES["barbell-bench-press"];
const pullup = EXERCISES["assisted-pull-up"];

type S = [kg: number, reps: number, pain?: boolean];
const log = (day: number, sets: S[], min = 6): ExerciseSessionLog => ({
  sessionId: `s${day}`,
  date: new Date(2026, 0, day, 10).toISOString(),
  sets: sets.map(([weightKg, reps, pain], i) => ({ setIndex: i + 1, weightKg, reps, rir: "1-2", pain: !!pain, targetRepMin: min, targetRepMax: 10 })),
});

describe("progress per exercise", () => {
  it("uses the hardest weight, the best e1RM, and marks only real records", () => {
    const { metric, points } = buildProgress([log(8, [[50, 9], [50, 8]]), log(1, [[50, 8], [45, 12]]), log(15, [[50, 9]])], bench);
    expect(metric).toBe("weight");
    expect(points.map((p) => p.sessionId)).toEqual(["s1", "s8", "s15"]);
    expect(points[0]).toMatchObject({ weightKg: 50, reps: 8, isRecord: false });
    expect(points[1].e1rmKg).toBeCloseTo(65);
    expect(points.map((p) => p.isRecord)).toEqual([false, true, false]);
  });

  it("never counts pain sets as a result", () => {
    const { points } = buildProgress([log(1, [[50, 8]]), log(8, [[60, 8, true], [50, 8]]), log(15, [[60, 5, true]])], bench);
    expect(points[1]).toMatchObject({ weightKg: 50, hadPain: true, isRecord: false });
    expect(points[2]).toMatchObject({ weightKg: 60, best: null, e1rmKg: null, score: null, hadPain: true, isRecord: false });
  });

  it("treats less help as harder on assisted machines, but not for a single rep", () => {
    const { metric, points } = buildProgress([log(1, [[30, 10]]), log(8, [[10, 1], [25, 8]]), log(15, [[25, 12]])], pullup);
    expect(metric).toBe("assisted");
    expect(points[1].best).toEqual({ weightKg: 25, reps: 8 });
    expect(points.map((p) => p.isRecord)).toEqual([false, true, false]);
    expect(points.every((p) => p.e1rmKg === null)).toBe(true);
  });

  it("follows reps when no weight was ever used", () => {
    const { metric, points } = buildProgress([log(1, [[0, 12]]), log(8, [[0, 15]])], EXERCISES["band-pull-apart"]);
    expect(metric).toBe("reps");
    expect(points[1].isRecord).toBe(true);
  });

  it("handles no data, and skips warm-ups and running sessions", () => {
    expect(buildProgress([], bench).points).toEqual([]);
    const session = (id: string, status: Session["status"]) => ({ id, status, startedAt: "2026-01-05T10:00:00.000Z", plan: [], dayType: "push" }) as unknown as Session;
    const set = (sessionId: string, isWarmup: boolean) => ({ id: sessionId + isWarmup, sessionId, isWarmup, exerciseId: bench.id, setIndex: 1, weightKg: 50, reps: 8, rir: "0", pain: false, targetRepMin: 6, targetRepMax: 10 }) as unknown as SetLog;
    expect(progressByExercise([session("a", "in_progress"), session("b", "completed")], [set("a", false), set("b", true)]).size).toBe(0);
  });
});

describe("stuck", () => {
  const p = (...l: ExerciseSessionLog[]) => buildProgress(l, bench).points;
  it("needs four sessions", () => {
    const pts = p(log(1, [[50, 8]]), log(5, [[50, 8]]), log(9, [[50, 8]]));
    expect(canJudgeStuck(pts)).toBe(false);
    expect(isStuck(pts)).toBe(false);
  });
  it("is three sessions without beating the one before", () => {
    expect(isStuck(p(log(1, [[50, 8]]), log(5, [[50, 8]]), log(9, [[50, 7]]), log(13, [[50, 8]])))).toBe(true);
    expect(isStuck(p(log(1, [[50, 8]]), log(5, [[50, 8]]), log(9, [[50, 9]]), log(13, [[50, 8]])))).toBe(false);
  });
  it("does not blame a long break", () => {
    expect(isStuck(p(log(1, [[50, 8]]), log(5, [[50, 8]]), log(25, [[45, 8]]), log(29, [[45, 8]])))).toBe(false);
  });
});

describe("chart ticks", () => {
  it.each([[50, 50], [0, 0], [47.5, 52.5], [20, 140], [0, 15], [78.2, 78.9]])("cover %d to %d", (a, b) => {
    const t = niceTicks(a, b);
    expect(t.length).toBeGreaterThanOrEqual(3);
    expect(t.length).toBeLessThanOrEqual(7);
    expect(t[0]).toBeLessThanOrEqual(a);
    expect(t[0]).toBeGreaterThanOrEqual(0);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(b);
  });
});
