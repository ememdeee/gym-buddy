import { getExercise } from "../data/exercises";
import { ROUTINES } from "../data/routines";
import type { DayType, Exercise } from "../data/types";
import type { PlanItem, Settings } from "../db/types";
import { applyLayoff, effectiveRepMax, fmtKg, roundTo, trendOf, type ExerciseState } from "./progression";

export type StateMap = Record<string, ExerciseState | null | undefined>;

export function warmupsFor(pairs: [number, number][] | undefined, workKg: number | null, ex: Exercise) {
  if (!pairs || workKg == null || ex.assisted) return [];
  const out: { weightKg: number; reps: number }[] = [];
  for (const [pct, reps] of pairs) {
    let w = roundTo(workKg * pct, ex.weightIncrementKg);
    if (ex.barWeightKg) w = Math.max(ex.barWeightKg, w);
    if (w >= workKg) continue;
    if (out.some((o) => o.weightKg === w)) continue;
    out.push({ weightKg: w, reps });
  }
  return out;
}

/** Recommendation for one exercise slot. */
export function recommendationFor(exerciseId: string, states: StateMap, now: Date) {
  const ex = getExercise(exerciseId);
  const st = states[exerciseId];
  if (!st) {
    return { ex, recommendedKg: null as number | null, reason: "Latihan baru! Pakai beban yang terasa pas, nanti aku yang hitung selanjutnya.", trend: "new" as const };
  }
  const lay = applyLayoff(st, now, ex);
  return {
    ex,
    recommendedKg: lay.weightKg as number | null,
    reason: lay.reason ?? st.reason,
    trend: trendOf(lay.weightKg, st.workingWeightKg, ex),
  };
}

export function makePlanItem(
  exerciseId: string,
  base: { routineExerciseId: string; alternatives: string[]; sets: number; repMin: number; repMax: number; restSec: number; warmups?: [number, number][] },
  states: StateMap,
  now: Date,
): PlanItem {
  const r = recommendationFor(exerciseId, states, now);
  const alternatives = [base.routineExerciseId, ...base.alternatives].filter((id, i, a) => id !== exerciseId && a.indexOf(id) === i);
  return {
    exerciseId,
    routineExerciseId: base.routineExerciseId,
    alternatives,
    sets: base.sets,
    repMin: base.repMin,
    repMax: effectiveRepMax(base.repMax, r.recommendedKg, r.ex),
    restSec: base.restSec,
    warmups: warmupsFor(base.warmups, r.recommendedKg, r.ex),
    recommendedKg: r.recommendedKg,
    currentKg: r.recommendedKg,
    reason: r.reason,
    trend: r.trend,
  };
}

export function buildPlan(
  dayType: DayType,
  mode: "normal" | "short",
  settings: Pick<Settings, "exerciseSwaps" | "restMultiplier">,
  states: StateMap,
  now: Date,
): PlanItem[] {
  const routine = ROUTINES[dayType];
  const items = mode === "short" ? routine.items.slice(0, 4) : routine.items;
  return items.map((item) => {
    const exerciseId = settings.exerciseSwaps[item.exerciseId] ?? item.exerciseId;
    const sets = mode === "short" ? Math.min(3, item.sets >= 3 ? item.sets - 1 : item.sets) : item.sets;
    const rest = Math.round((item.restSec * settings.restMultiplier * (mode === "short" ? 0.75 : 1)) / 5) * 5;
    return makePlanItem(
      exerciseId,
      {
        routineExerciseId: item.exerciseId,
        alternatives: item.alternativeExerciseIds,
        sets,
        repMin: item.repMin,
        repMax: item.repMax,
        restSec: Math.max(30, rest),
        warmups: item.warmups,
      },
      states,
      now,
    );
  });
}

export function estimateMinutes(plan: PlanItem[], withGeneralWarmup = true): number {
  let sec = withGeneralWarmup ? 300 : 0;
  for (const it of plan) {
    if (it.skipped) continue;
    sec += it.warmups.length * 75;
    sec += it.sets * 40 + (it.sets - 1) * it.restSec + 90; // last rest + changeover
  }
  return Math.round(sec / 60 / 5) * 5;
}

export function weightLabel(kg: number | null, ex: Exercise): string {
  if (kg == null) return "isi beban";
  const unit = ex.assisted ? "kg bantuan" : "kg";
  return `${fmtKg(kg)} ${unit}${ex.weightMode === "perHand" ? " /tangan" : ""}`;
}
