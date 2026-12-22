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
  /** From a deload week: light on purpose, so it says nothing about progress. */
  deload?: boolean;
}

export type LastSet = Pick<WorkSet, "weightKg" | "reps" | "rir">;

export interface ExerciseState {
  exerciseId: string;
  workingWeightKg: number;
  nextWeightKg: number;
  reason: string;
  /** Sessions in a row where even the first set missed the bottom of the range. */
  failStreak: number;
  /** Sessions in a row at this weight without more reps than the best one. */
  stallCount: number;
  /** Best average reps per set at the current working weight. */
  bestAvgReps: number;
  /** After a big jump: a realistic, lower bottom of the range at nextWeightKg. */
  easeMin?: number;
  lastPerformedAt: string;
  bestE1rmKg: number;
  /** Sets of the last session by set index: prefill and rep goals. */
  lastSets: Record<number, LastSet>;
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

/** Reps the set could have reached: done + left in the tank. "3+" counts as 3, the safe reading. */
export function capacity(s: { reps: number; rir: Rir | null }): number {
  return s.reps + (s.rir === "3+" ? 3 : s.rir === "1-2" ? 1.5 : 0);
}

/**
 * Epley the other way round: reps to expect at another weight.
 * null = cannot be estimated (assisted machine without body weight, band, no load).
 */
export function predictReps(fromKg: number, reps: number, toKg: number, ex: Exercise): number | null {
  if (ex.assisted || fromKg <= 0 || toKg <= 0) return null;
  // Two decimals: 5.9999 must read as 6.
  return Math.round(3000 * (e1rm(fromKg, reps) / toKg - 1)) / 100;
}

/** Below an empty bar: another exercise, a lighter bar or a typo. We cannot know which, so never compare it. */
export function belowBar(weightKg: number, ex: Exercise): boolean {
  return ex.barWeightKg != null && weightKg < ex.barWeightKg;
}

/**
 * Steps are counted from the weight the user actually used, not from a fixed
 * grid: 16 kg + one 2.5 kg step = 18.5 kg. For assisted machines "harder" means less help.
 */
function harder(weight: number, steps: number, ex: Exercise): number {
  const delta = steps * ex.weightIncrementKg;
  return Math.max(0, roundTo(ex.assisted ? weight - delta : weight + delta, 0.25));
}

export function easier(weight: number, steps: number, ex: Exercise): number {
  const delta = steps * ex.weightIncrementKg;
  const next = Math.max(0, roundTo(ex.assisted ? weight + delta : weight - delta, 0.25));
  // Never cross from "with the bar" to less than an empty bar.
  return ex.barWeightKg != null && weight >= ex.barWeightKg ? Math.max(ex.barWeightKg, next) : next;
}

/** Whole steps closest to a cut of pct. 0 when one step is much more than that. */
export function stepsFor(weight: number, pct: number, ex: Exercise): number {
  return Math.round((weight * pct) / ex.weightIncrementKg);
}

/** Highest rep goal we ask for before the weight goes up anyway. */
function repCap(repMax: number, ex: Exercise): number {
  return Math.max(repMax, ex.category === "isolation" ? 20 : 15);
}

/**
 * Top of the rep range at this weight. When the next step is a big jump, the
 * range grows just enough that repMin should still be reachable after the jump.
 */
export function effectiveRepMax(repMin: number, repMax: number, weightKg: number | null, ex: Exercise): number {
  if (weightKg == null || weightKg <= 0 || ex.assisted) return repMax;
  const needed = Math.ceil(30 * (e1rm(harder(weightKg, 1, ex), repMin) / weightKg - 1) - 1e-6);
  return Math.max(repMax, Math.min(needed, repCap(repMax, ex)));
}

/**
 * The smallest cut that should bring the reps back into the range, or null when
 * a cut does not help (one step down would be further off than staying).
 */
export function lighterWeight(weight: number, cap: number, repMin: number, repMax: number, ex: Exercise): number | null {
  if (ex.assisted) return easier(weight, Math.max(1, stepsFor(weight, 0.1, ex)), ex);
  let best = null as { kg: number; reps: number } | null;
  for (let k = 1; ; k++) {
    const kg = easier(weight, k, ex);
    const reps = predictReps(weight, cap, kg, ex);
    if (reps == null || kg >= weight || (best && kg === best.kg)) break;
    if (best && kg < weight * 0.65) break;
    best = { kg, reps };
    if (reps >= repMin + 1) break;
  }
  if (!best) return null;
  const tooMany = Math.max(0, best.reps - repMax);
  const tooFew = Math.max(0, repMin - cap);
  return tooMany > 0 && tooMany >= tooFew ? null : best.kg;
}

/**
 * The weight a session is judged by: the hardest one that reached the bottom of
 * the range. If none did, the easiest one used. So a mid-session drop counts.
 */
function baseWeight(sets: WorkSet[], ex: Exercise): number {
  const ok = sets.filter((s) => !s.pain && s.reps >= s.targetRepMin).map((s) => s.weightKg);
  if (ok.length) return ex.assisted ? Math.min(...ok) : Math.max(...ok);
  const all = sets.map((s) => s.weightKg);
  return ex.assisted ? Math.max(...all) : Math.min(...all);
}

/** The weight a session is judged by and the sets that count for it, without pain when possible. */
function judge(sets: WorkSet[], ex: Exercise): { weight: number; judged: WorkSet[] } {
  const weight = baseWeight(sets, ex);
  const atWeight = sets.filter((s) => s.weightKg === weight);
  const clean = atWeight.filter((s) => !s.pain);
  return { weight, judged: clean.length ? clean : atWeight };
}

/** Even the first set missed the bottom of the range. Pain is another story, so that is not a miss. */
export function missedRepMin(log: ExerciseSessionLog, ex: Exercise): boolean {
  const sets = log.sets.filter((s) => s.reps > 0 || s.pain);
  if (!sets.length || sets.some((s) => s.pain)) return false;
  const [first] = judge(sets, ex).judged;
  return first.reps < first.targetRepMin;
}

const DAY_MS = 86_400_000;
const LAYOFF_DAYS = 14;

/** Double progression with reps in reserve and a rep estimate (plan section 9.2). */
export function nextState(prev: ExerciseState | null, log: ExerciseSessionLog, ex: Exercise): ExerciseState | null {
  const sets = log.sets.filter((s) => s.reps > 0 || s.pain);
  if (sets.length === 0) return prev;
  if (log.deload) return prev && afterDeload(prev, log, sets, ex);

  const { weight, judged } = judge(sets, ex);
  const first = judged[0];
  const repMin = first.targetRepMin;
  const repMax = Math.max(...judged.map((s) => s.targetRepMax));
  const anyPain = sets.some((s) => s.pain);

  // Streaks only mean something at the same weight and without a long break.
  const recent = prev != null && new Date(log.date).getTime() - new Date(prev.lastPerformedAt).getTime() <= LAYOFF_DAYS * DAY_MS;
  const same = recent && prev!.workingWeightKg === weight ? prev! : null;
  let failStreak = same?.failStreak ?? 0;
  const avg = judged.reduce((n, s) => n + s.reps, 0) / judged.length;
  const improved = !same || avg > same.bestAvgReps + 0.01;
  let stallCount = improved ? 0 : same!.stallCount + 1;
  const bestAvgReps = Math.max(avg, same?.bestAvgReps ?? 0);

  // Keep a lowered bottom while the user is still growing into this weight.
  let easeMin = prev?.easeMin != null && prev.nextWeightKg === weight && judged.some((s) => s.reps < prev.easeMin! + 2) ? prev.easeMin : undefined;

  const weakestReps = Math.min(...judged.map((s) => s.reps));
  const weakestCap = Math.min(...judged.map(capacity));
  const up = harder(weight, 1, ex);
  const upReps = predictReps(weight, weakestCap, up, ex);
  const reachedTop = judged.every((s) => s.reps >= s.targetRepMax);
  const allEasy = judged.every((s) => s.rir === "3+" && s.reps >= s.targetRepMin);
  const upIsOk = upReps == null || upReps >= repMin;
  const kg = `${fmtKg(weight)} kg`;

  let next = weight;
  let reason: string;

  const jump = (why: string) => {
    next = up;
    failStreak = 0;
    stallCount = 0;
    easeMin = undefined;
    if (upReps != null && upReps < repMin) {
      easeMin = Math.min(repMin, Math.max(5, Math.floor(upReps)));
      reason = `${why} Lompatannya besar, jadi ${easeMin} rep dulu juga sudah bagus.`;
    } else reason = why;
  };
  reason = "";

  if (anyPain) {
    const lower = prev?.lastHadPain ? easier(weight, Math.max(1, stepsFor(weight, 0.1, ex)), ex) : weight;
    next = lower;
    reason =
      lower !== weight
        ? "Dua sesi berturut-turut ada nyeri, jadi beban aku turunkan. Kalau masih sakit, ganti latihannya ya."
        : "Terakhir ada nyeri di sini, jadi beban tidak aku naikkan. Mulai pelan ya.";
  } else if (ex.equipment === "band" && weight === 0) {
    reason = reachedTop ? `Semua set sudah ${repMax} rep. Coba band yang lebih tebal.` : "Tambah rep dulu, band tetap.";
  } else if (allEasy && reachedTop) {
    // Two steps, only within +10% and only if the reps should still fit.
    const two = harder(weight, 2, ex);
    const twoReps = predictReps(weight, weakestCap, two, ex);
    if (2 * ex.weightIncrementKg <= weight * 0.1 + 1e-6 && (twoReps == null || twoReps >= repMin)) {
      next = two;
      failStreak = 0;
      stallCount = 0;
      easeMin = undefined;
      reason = `Semua set ${repMax} rep dan masih sisa 3+, jadi naik 2 langkah dari ${kg}.`;
    } else if (upIsOk || weakestReps >= repCap(repMax, ex)) jump(`Semua set ${repMax} rep dan masih sisa 3+, jadi naik dari ${kg}.`);
    else reason = `Naik satu langkah masih kejauhan. Kejar ${effectiveRepMax(repMin, repMax, weight, ex)} rep dulu di ${kg}.`;
  } else if (allEasy && upReps != null && upIsOk) {
    jump(`Di ${kg} kamu masih sisa 3+ rep, jadi naik satu langkah.`);
  } else if (reachedTop && (upIsOk || weakestReps >= repCap(repMax, ex))) {
    jump(`Semua set capai ${repMax} rep di ${kg}, waktunya naik.`);
  } else if (reachedTop && stallCount < 2) {
    reason = `${fmtKg(up)} kg diperkirakan cuma dapat ${Math.max(1, Math.floor(upReps!))} rep. Kejar ${effectiveRepMax(repMin, repMax, weight, ex)} rep dulu di ${kg}.`;
    failStreak = 0;
  } else if (first.reps < repMin) {
    failStreak += 1;
    const lower = failStreak >= 2 ? lighterWeight(weight, capacity(first), repMin, repMax, ex) : null;
    if (failStreak < 2) reason = `Set 1 baru ${first.reps} rep dari target ${repMin}. Coba ${kg} sekali lagi.`;
    else if (lower != null) {
      next = lower;
      failStreak = 0;
      easeMin = undefined;
      reason = `Dua sesi set 1 belum sampai ${repMin} rep di ${kg}. Turun dulu biar teknik mantap.`;
    } else reason = `Turun satu langkah malah terlalu ringan. Tetap ${kg}, tambah rep pelan-pelan.`;
  } else if (stallCount >= 2) {
    failStreak = 0;
    const bigStep = ex.weightIncrementKg > weight * 0.1;
    const lower = easier(weight, stepsFor(weight, 0.1, ex), ex);
    if (bigStep && upReps != null && upReps >= repMin - 2) {
      jump(`Sudah 3 sesi rep mentok di ${kg}. Coba naik biar ada tantangan baru.`);
    } else if (lower !== weight) {
      next = lower;
      stallCount = 0;
      easeMin = undefined;
      reason = `Sudah 3 sesi rep belum nambah di ${kg}. Turun sedikit, lalu kita naik lagi pelan-pelan.`;
    } else reason = `Rep belum nambah 3 sesi, tapi turun satu langkah terlalu ringan. Tetap ${kg}, istirahat lebih lama.`;
  } else {
    failStreak = 0;
    const drop = sets.find((s) => s.setIndex > first.setIndex && s.reps < s.targetRepMin && (ex.assisted ? s.weightKg >= weight : s.weightKg <= weight));
    const tooHeavy = sets.find((s) => (ex.assisted ? s.weightKg < weight : s.weightKg > weight));
    if (drop) reason = `Set ${first.setIndex} dapat ${first.reps} rep, set ${drop.setIndex} tinggal ${drop.reps}. Beban pas, tapi istirahat lebih lama dan sisakan 1–2 rep.`;
    else if (tooHeavy) reason = `${fmtKg(tooHeavy.weightKg)} kg masih kelebihan, ${kg} pas. Tambah rep dulu di sini.`;
    else reason = `Tambah rep dulu di ${kg}. Naik kalau semua set sudah ${effectiveRepMax(repMin, repMax, weight, ex)} rep.`;
  }

  const lastSets: Record<number, LastSet> = {};
  for (const s of sets) lastSets[s.setIndex] = { weightKg: s.weightKg, reps: s.reps, rir: s.rir };

  let best = prev?.bestE1rmKg ?? 0;
  if (!ex.assisted) {
    for (const s of sets) if (!s.pain && s.reps > 0 && !belowBar(s.weightKg, ex)) best = Math.max(best, e1rm(s.weightKg, s.reps));
  }

  return {
    exerciseId: ex.id,
    workingWeightKg: weight,
    nextWeightKg: next,
    reason,
    failStreak,
    stallCount,
    bestAvgReps,
    easeMin,
    lastPerformedAt: log.date,
    bestE1rmKg: best,
    lastSets,
    lastHadPain: anyPain,
  };
}

/**
 * A deload session leaves the progression alone, but it is no break either. Only pain
 * counts: then the weight does not go up afterwards.
 */
function afterDeload(prev: ExerciseState, log: ExerciseSessionLog, sets: WorkSet[], ex: Exercise): ExerciseState {
  const state = { ...prev, lastPerformedAt: log.date };
  if (!sets.some((s) => s.pain)) return state;
  state.lastHadPain = true;
  state.reason = "Di minggu ringan ada nyeri di sini, jadi beban tidak aku naikkan. Mulai pelan ya.";
  if (trendOf(prev.nextWeightKg, prev.workingWeightKg, ex) === "up") {
    state.nextWeightKg = prev.workingWeightKg;
    state.easeMin = undefined;
  }
  return state;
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
  const days = Math.floor((now.getTime() - new Date(state.lastPerformedAt).getTime()) / DAY_MS);
  if (days <= LAYOFF_DAYS) return { weightKg: state.nextWeightKg };
  const pct = days > 30 ? 0.2 : 0.1;
  // Nearest whole step. On light dumbbells 10% is less than half a step: then just don't go up.
  const steps = stepsFor(state.nextWeightKg, pct, ex);
  if (steps > 0) return { weightKg: easier(state.nextWeightKg, steps, ex), reason: `Udah ${days} hari nggak latihan ini, beban aku turunin dikit biar enak lagi.` };
  const w = ex.assisted ? Math.max(state.nextWeightKg, state.workingWeightKg) : Math.min(state.nextWeightKg, state.workingWeightKg);
  return { weightKg: w, reason: `Udah ${days} hari nggak latihan ini. Beban nggak naik dulu, sisakan 2–3 rep.` };
}

export function trendOf(recommended: number, working: number, ex: Exercise): "up" | "same" | "down" {
  if (recommended === working) return "same";
  const up = ex.assisted ? recommended < working : recommended > working;
  return up ? "up" : "down";
}

export interface DoneSet {
  weightKg: number;
  reps: number;
  rir: Rir | null;
  /** Real rest before this set, null for the first one. */
  restSec: number | null;
}

export interface MidAdvice {
  text: string;
  /** Offer another weight for the next set. */
  weightKg?: number;
  /** Offer this much extra rest, same weight. */
  addRestSec?: number;
}

const LONG_REST_SEC = 180;

/** Coach reaction after a set (plan 9.3). `sets` = today's sets of this exercise, the last one just finished. */
export function midSessionAdvice(args: { sets: DoneSet[]; totalSets: number; repMin: number; repMax: number; ex: Exercise; deload?: boolean }): MidAdvice | null {
  const { sets, totalSets, repMin, repMax, ex } = args;
  const cur = sets[sets.length - 1];
  if (!cur || cur.reps <= 0 || sets.length >= totalSets) return null;
  const before = sets.slice(0, -1).filter((s) => s.reps > 0);
  const prev = before[before.length - 1];
  const kg = `${fmtKg(cur.weightKg)} kg`;

  if (cur.rir === "3+") {
    // In a deload week easy is the goal.
    if (args.deload || cur.reps < repMin) return null;
    // Offered once per weight: "Tetap" is respected.
    if (prev && prev.weightKg === cur.weightKg && prev.rir === "3+" && prev.reps >= repMin) return null;
    const w = harder(cur.weightKg, 1, ex);
    if (w === cur.weightKg || (ex.equipment === "band" && cur.weightKg === 0)) return null;
    const reps = predictReps(cur.weightKg, capacity(cur), w, ex);
    if (reps == null ? cur.reps < repMax : reps < repMin) return null;
    const about = reps == null ? "" : `, perkiraan dapat ${Math.floor(reps)} rep`;
    return { weightKg: w, text: `${cur.reps} rep dan masih sisa 3+, berarti kurang berat. Coba ${fmtKg(w)} kg${about}?` };
  }

  if (capacity(cur) >= repMin) return null;

  const strong = before.find((s) => s.reps >= repMin && (ex.assisted ? s.weightKg <= cur.weightKg : s.weightKg >= cur.weightKg));
  const missedBefore = prev != null && prev.weightKg === cur.weightKg && capacity(prev) < repMin;
  if (strong && !missedBefore && (cur.restSec ?? 0) < LONG_REST_SEC) {
    const rested = cur.restSec != null ? ` setelah istirahat ${Math.round(cur.restSec)} dtk` : "";
    return {
      addRestSec: 60,
      text: `Tadi kuat ${strong.reps} rep, sekarang ${cur.reps}${rested}. Ini capek, bukan kelebihan beban. Tambah istirahat 1 menit, lalu sisakan 1–2 rep?`,
    };
  }

  const w = lighterWeight(cur.weightKg, capacity(cur), repMin, repMax, ex);
  if (w == null) return { text: `Turun satu langkah malah terlalu ringan. Tetap ${kg}, istirahat cukup. Rep kurang dari ${repMin} nggak apa-apa.` };
  const reps = predictReps(cur.weightKg, capacity(cur), w, ex);
  const about = reps == null ? "" : `, perkiraan dapat ${Math.floor(reps)} rep`;
  const why = strong ? `Ototnya sudah capek, ${cur.reps} rep dari target ${repMin}.` : `${kg} baru dapat ${cur.reps} rep dari target ${repMin}, kelebihan berat.`;
  return { weightKg: w, text: `${why} Pakai ${fmtKg(w)} kg${about}?` };
}
