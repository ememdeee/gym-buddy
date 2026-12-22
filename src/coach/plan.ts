import { getExercise } from "../data/exercises";
import { ROUTINES } from "../data/routines";
import type { DayType, Exercise } from "../data/types";
import type { PlanItem, Settings } from "../db/types";
import { applyLayoff, belowBar, easier, effectiveRepMax, fmtKg, predictReps, roundTo, stepsFor, trendOf, type ExerciseState } from "./progression";

export type StateMap = Record<string, ExerciseState | null | undefined>;

export function warmupsFor(pairs: [number, number][] | undefined, workKg: number | null, ex: Exercise) {
  // Below the bar weight we do not know what the number means, so no warm-up math.
  if (!pairs || workKg == null || ex.assisted || belowBar(workKg, ex)) return [];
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

/** Deload week (plan 9.6): 90% of the working weight in whole steps, and never harder than the normal advice. */
function deloadWeight(st: ExerciseState, normalKg: number, ex: Exercise) {
  const work = st.workingWeightKg;
  const light = easier(work, stepsFor(work, 0.1, ex), ex);
  const kg = ex.assisted ? Math.max(light, normalKg) : Math.min(light, normalKg);
  const help = ex.assisted ? "bantuan " : "";
  const what = kg === work ? "beban tetap, set-nya yang dikurangi" : `cukup ${help}${fmtKg(kg)} kg, biasanya ${fmtKg(work)} kg`;
  const pain = st.lastHadPain ? " Terakhir ada nyeri di sini, jadi mulai pelan ya." : "";
  return { recommendedKg: kg as number | null, reason: `Minggu ringan: ${what}. Sisakan 3+ rep.${pain}`, trend: trendOf(kg, work, ex) };
}

/** Recommendation for one exercise slot. */
export function recommendationFor(exerciseId: string, states: StateMap, now: Date, deload = false) {
  const ex = getExercise(exerciseId);
  const st = states[exerciseId];
  if (!st) {
    return { ex, recommendedKg: null as number | null, easeMin: undefined as number | undefined, reason: "Latihan baru! Pakai beban yang terasa pas, nanti aku yang hitung selanjutnya.", trend: "new" as const };
  }
  const lay = applyLayoff(st, now, ex);
  if (deload) return { ex, easeMin: undefined, ...deloadWeight(st, lay.weightKg, ex) };
  return {
    ex,
    recommendedKg: lay.weightKg as number | null,
    easeMin: lay.weightKg === st.nextWeightKg ? st.easeMin : undefined,
    reason: lay.reason ?? st.reason,
    trend: trendOf(lay.weightKg, st.workingWeightKg, ex),
  };
}

export function makePlanItem(
  exerciseId: string,
  base: { routineExerciseId: string; alternatives: string[]; sets: number; repMin: number; repMax: number; restSec: number; warmups?: [number, number][] },
  states: StateMap,
  now: Date,
  deload = false,
): PlanItem {
  const r = recommendationFor(exerciseId, states, now, deload);
  const alternatives = [base.routineExerciseId, ...base.alternatives].filter((id, i, a) => id !== exerciseId && a.indexOf(id) === i);
  return {
    exerciseId,
    routineExerciseId: base.routineExerciseId,
    alternatives,
    sets: base.sets,
    repMin: Math.min(base.repMin, r.easeMin ?? base.repMin),
    // Fixed for the whole session, so the target does not move while typing a weight.
    repMax: deload ? base.repMax : effectiveRepMax(base.repMin, base.repMax, r.recommendedKg, r.ex),
    restSec: base.restSec,
    warmups: warmupsFor(base.warmups, r.recommendedKg, r.ex),
    recommendedKg: r.recommendedKg,
    currentKg: r.recommendedKg,
    reason: r.reason,
    trend: r.trend,
    ...(deload ? { deload: true } : {}),
  };
}

export function buildPlan(
  dayType: DayType,
  mode: "normal" | "short",
  settings: Pick<Settings, "exerciseSwaps" | "restMultiplier">,
  states: StateMap,
  now: Date,
  deload = false,
): PlanItem[] {
  const routine = ROUTINES[dayType];
  const items = mode === "short" ? routine.items.slice(0, 4) : routine.items;
  return items.map((item) => {
    const exerciseId = settings.exerciseSwaps[item.exerciseId] ?? item.exerciseId;
    const normal = mode === "short" ? Math.min(3, item.sets >= 3 ? item.sets - 1 : item.sets) : item.sets;
    // About half: 3 and 4 become 2, 2 becomes 1. Not halved twice in short mode.
    const sets = deload ? Math.min(normal, Math.ceil(item.sets / 2)) : normal;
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
      deload,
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

/** What to type for lifts with a bar, with a check of the number. */
export function weightHint(kg: number | null, ex: Exercise): string | null {
  if (ex.equipment === "ezbar") return "Isi beban total: bar + semua pelat.";
  const bar = ex.barWeightKg;
  if (bar == null) return null;
  if (kg != null && belowBar(kg, ex)) return `${fmtKg(kg)} kg lebih ringan dari bar standar (${fmtKg(bar)} kg). Cek lagi, mungkin latihannya beda (misalnya dumbbell). Kalau bar-mu memang ringan, biarkan saja.`;
  if (kg === bar) return `Beban total: bar ${fmtKg(bar)} kg tanpa pelat.`;
  if (kg != null) return `Beban total: bar ${fmtKg(bar)} kg + pelat ${fmtKg((kg - bar) / 2)} kg di tiap sisi.`;
  return `Isi beban total: bar (${fmtKg(bar)} kg) + semua pelat.`;
}

/** Reps to prefill for a set, plus a short goal. Converts when the weight changed. */
export function repHint(state: ExerciseState | null | undefined, it: PlanItem, setNo: number): { reps: number; source: string; goal?: string } {
  const ex = getExercise(it.exerciseId);
  const today = it.doneSets?.filter((s) => s.reps > 0) ?? [];
  const idx = state ? Object.keys(state.lastSets).map(Number).filter((k) => k <= setNo && state.lastSets[k].reps > 0).sort((a, b) => b - a)[0] : undefined;
  const last = idx != null ? state!.lastSets[idx] : undefined;
  const from = last ?? today[today.length - 1];
  const fallback = { reps: it.repMin, source: "Ubah sesuai rep yang berhasil" };
  if (it.deload) return { reps: from ? Math.min(it.repMax, Math.max(it.repMin, from.reps)) : it.repMin, source: fallback.source, goal: "Minggu ringan: stop saat masih sisa 3+ rep." };
  if (!from) return fallback;
  if (it.currentKg == null || from.weightKg === it.currentKg) {
    if (!last) return { reps: from.reps, source: "Terisi dari set sebelumnya" };
    const goal = idx === setNo && from.reps < it.repMax ? `Sesi lalu set ini ${from.reps} rep. Coba ${from.reps + 1} ya.` : undefined;
    return { reps: from.reps, source: "Terisi dari sesi lalu", goal };
  }
  const p = predictReps(from.weightKg, from.reps, it.currentKg, ex);
  // Far apart, or one side below the bar: an estimate would be nonsense.
  if (p == null || p < 1 || p > 30 || belowBar(from.weightKg, ex) !== belowBar(it.currentKg, ex)) return fallback;
  const reps = Math.floor(p);
  return { reps, source: "Perkiraan, karena bebannya beda", goal: last ? `Beban beda dari sesi lalu, perkiraan sekitar ${reps} rep.` : undefined };
}
