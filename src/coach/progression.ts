import type { Exercise, Rir } from "../data/types";

export interface WorkSet {
  setIndex: number;
  weightKg: number;
  reps: number;
  rir: Rir | null;
  pain: boolean;
  targetRepMin: number;
  targetRepMax: number;
}

export interface ExerciseSessionLog {
  sessionId: string;
  date: string;
  sets: WorkSet[];
}

export interface ExerciseState {
  exerciseId: string;
  workingWeightKg: number;
  nextWeightKg: number;
  reason: string;
  failStreak: number;
  lastPerformedAt: string;
  bestE1rmKg: number;
  /** Reps per set index from the last session, used to prefill the log sheet. */
  lastReps: Record<number, number>;
  lastHadPain: boolean;
}

/** Round to the nearest step the equipment allows, without float noise. */
export function roundTo(weight: number, step: number): number {
  if (step <= 0) return Math.round(weight * 100) / 100;
  return Math.round(Math.round(weight / step) * step * 100) / 100;
}

export function fmtKg(n: number): string {
  return n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

export function e1rm(weightKg: number, reps: number): number {
  return weightKg * (1 + reps / 30);
}

/**
 * Small exercises with a big jump: if one step is more than 10% of the current
 * weight, the top of the rep range goes up to 20 before the weight rises.
 * Applies to isolation lifts only.
 */
export function effectiveRepMax(repMax: number, weightKg: number | null, ex: Exercise): number {
  // Only small (isolation) lifts: a compound row at 30 kg should stay at 8–12.
  if (ex.assisted || ex.category !== "isolation" || weightKg == null || weightKg <= 0) return repMax;
  return ex.weightIncrementKg / weightKg > 0.1 ? Math.max(repMax, 20) : repMax;
}

/** Signed step: for assisted machines "harder" means less help. */
/**
 * Steps are counted from the weight the user actually used, not from a fixed
 * grid: 16 kg + one 2.5 kg step = 18.5 kg, not a jump to the next multiple.
 */
function harder(weight: number, steps: number, ex: Exercise): number {
  const delta = steps * ex.weightIncrementKg;
  const next = ex.assisted ? weight - delta : weight + delta;
  return Math.max(0, roundTo(next, 0.25));
}

/** About pct lighter (or more help), in whole steps from the current weight, at least one step. */
function easierByPct(weight: number, pct: number, ex: Exercise): number {
  const inc = ex.weightIncrementKg;
  const steps = Math.max(1, Math.round((weight * pct) / inc));
  const next = ex.assisted ? weight + steps * inc : weight - steps * inc;
  return Math.max(0, roundTo(next, 0.25));
}


/** Pick the weight a session is judged by. */
function baseWeight(sets: WorkSet[], ex: Exercise, firstTime: boolean): number {
  const weights = sets.map((s) => s.weightKg);
  const hardest = ex.assisted ? Math.min(...weights) : Math.max(...weights);
  if (!firstTime) return hardest;
  // First time: heaviest set that reached the bottom of the range.
  const ok = sets.filter((s) => s.reps >= s.targetRepMin).map((s) => s.weightKg);
  if (ok.length) return ex.assisted ? Math.min(...ok) : Math.max(...ok);
  return ex.assisted ? Math.max(...weights) : Math.min(...weights);
}

/** Double progression with reps in reserve (plan section 9.2). */
export function nextState(prev: ExerciseState | null, log: ExerciseSessionLog, ex: Exercise): ExerciseState | null {
  const sets = log.sets.filter((s) => s.reps > 0 || s.pain);
  if (sets.length === 0) return prev;

  const weight = baseWeight(sets, ex, prev == null);
  const judged = sets.filter((s) => s.weightKg === weight);
  const inc = ex.weightIncrementKg;

  const allMax = judged.every((s) => s.reps >= s.targetRepMax);
  const anyFail = judged.some((s) => s.reps < s.targetRepMin);
  const allEasy = judged.every((s) => s.rir === "3+");
  const anyPain = sets.some((s) => s.pain);
  const repMax = Math.max(...judged.map((s) => s.targetRepMax));

  let failStreak = prev?.failStreak ?? 0;
  let next = weight;
  let reason: string;

  if (anyPain) {
    reason = "Tadi ada nyeri, beban tidak aku naikkan.";
  } else if (allMax && allEasy) {
    // Two steps, capped at +10% (but always at least one step).
    const cap = Math.max(inc, Math.floor((weight * 0.1) / inc) * inc);
    const steps = Math.min(2 * inc, cap) / inc;
    next = harder(weight, steps, ex);
    failStreak = 0;
    reason = steps >= 2 ? "Kemarin masih banyak sisa tenaga, naik 2 langkah." : `Naik ${fmtKg(inc)} kg, semua set capai ${repMax} rep dengan sisa tenaga.`;
  } else if (allMax) {
    next = harder(weight, 1, ex);
    failStreak = 0;
    reason = `Naik ${fmtKg(inc)} kg, semua set capai ${repMax} rep.`;
  } else if (anyFail) {
    failStreak += 1;
    if (failStreak >= 2) {
      next = easierByPct(weight, 0.1, ex);
      failStreak = 0;
      reason = "Turun 10% dulu biar teknik mantap.";
    } else {
      reason = "Coba lagi beban yang sama.";
    }
  } else {
    failStreak = 0;
    reason = "Tambah repetisi dulu, beban tetap.";
  }

  const lastReps: Record<number, number> = {};
  for (const s of sets) lastReps[s.setIndex] = s.reps;

  let best = prev?.bestE1rmKg ?? 0;
  if (!ex.assisted) {
    for (const s of sets) if (!s.pain && s.reps > 0) best = Math.max(best, e1rm(s.weightKg, s.reps));
  }

  return {
    exerciseId: ex.id,
    workingWeightKg: weight,
    nextWeightKg: next,
    reason,
    failStreak,
    lastPerformedAt: log.date,
    bestE1rmKg: best,
    lastReps,
    lastHadPain: anyPain,
  };
}

/** Fold a whole history (oldest first) into the current state. */
export function computeState(history: ExerciseSessionLog[], ex: Exercise): ExerciseState | null {
  let state: ExerciseState | null = null;
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  for (const log of sorted) state = nextState(state, log, ex);
  return state;
}

/** Long break: lighter start (plan 9.2). Returns the weight and an optional reason. */
export function applyLayoff(state: ExerciseState, now: Date, ex: Exercise): { weightKg: number; reason?: string } {
  const days = Math.floor((now.getTime() - new Date(state.lastPerformedAt).getTime()) / 86_400_000);
  if (days <= 14) return { weightKg: state.nextWeightKg };
  const factor = days > 30 ? 0.8 : 0.9;
  const w = easierByPct(state.nextWeightKg, 1 - factor, ex);
  return { weightKg: w, reason: `Udah ${days} hari nggak latihan ini, beban aku turunin dikit biar enak lagi.` };
}

export function trendOf(recommended: number, working: number, ex: Exercise): "up" | "same" | "down" {
  if (recommended === working) return "same";
  const up = ex.assisted ? recommended < working : recommended > working;
  return up ? "up" : "down";
}

/** Coach reaction after a set (plan 9.3). */
export function midSessionSuggestion(args: {
  setNo: number;
  totalSets: number;
  reps: number;
  rir: Rir | null;
  repMin: number;
  repMax: number;
  weightKg: number;
  ex: Exercise;
}): { weightKg: number; text: string } | null {
  const { setNo, totalSets, reps, rir, repMin, repMax, weightKg, ex } = args;
  if (setNo >= totalSets) return null;
  if (setNo === 1 && reps >= repMax && rir === "3+") {
    const w = harder(weightKg, 1, ex);
    return { weightKg: w, text: `Kayaknya kurang berat. Pakai ${fmtKg(w)} kg untuk set berikutnya?` };
  }
  if (reps < repMin && rir === "0") {
    const w = easierByPct(weightKg, 0.1, ex);
    return { weightKg: w, text: `Set tadi berat banget. Turunkan ke ${fmtKg(w)} kg untuk set berikutnya?` };
  }
  return null;
}


