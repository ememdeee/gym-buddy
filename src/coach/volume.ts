import { EXERCISES } from "../data/exercises";
import { ROUTINES } from "../data/routines";
import type { DayType, Muscle, Rir } from "../data/types";
import type { PlanItem } from "../db/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** One finished work set, as far as volume and recovery care. */
export interface DoneSet {
  exerciseId: string;
  rir: Rir | null;
  pain?: boolean;
}

export interface TrainingItem {
  dayType: DayType;
  at: Date;
  /** Work sets that were really done. Left out = unknown, so the normal recipe is assumed. */
  sets?: DoneSet[];
  /** False for a session that was stopped early (see isValidSession). Default true. */
  valid?: boolean;
  /** Done in a deload week, so with about half the sets. */
  deload?: boolean;
}

export type MuscleSets = Partial<Record<Muscle, number>>;

/**
 * Weekly set targets (plan 8.5). Front delts, forearms and lower back have none:
 * the presses, curls and squats already cover them.
 */
export const WEEKLY_TARGET: MuscleSets = {
  upperBack: 14,
  lats: 10,
  rearDelts: 10,
  biceps: 10,
  chest: 10,
  sideDelts: 10,
  triceps: 10,
  quads: 10,
  hamstrings: 10,
  glutes: 10,
  calves: 10,
};
export const TARGET_MUSCLES = Object.keys(WEEKLY_TARGET) as Muscle[];

const LARGE = new Set<Muscle>(["upperBack", "lats", "chest", "quads", "hamstrings", "glutes", "lowerBack"]);
const EFFORT: Record<Rir, number> = { "0": 1.25, "1-2": 1, "3+": 0.75 };

/** Main muscle counts 1 set, helper muscles half a set. */
function addSet(into: MuscleSets, exerciseId: string, amount: number): void {
  const ex = EXERCISES[exerciseId];
  if (!ex) return;
  for (const m of ex.primaryMuscles) into[m] = (into[m] ?? 0) + amount;
  for (const m of ex.secondaryMuscles) into[m] = (into[m] ?? 0) + amount / 2;
}

function routineSets(day: DayType): DoneSet[] {
  return ROUTINES[day].items.flatMap((it) => Array.from({ length: it.sets }, () => ({ exerciseId: it.exerciseId, rir: "1-2" as const })));
}

const setsOf = (t: TrainingItem): DoneSet[] => t.sets ?? routineSets(t.dayType);

/** Growth volume of a session. Sets stopped by pain do not count. */
export function volumeOf(t: TrainingItem): MuscleSets {
  const out: MuscleSets = {};
  for (const s of setsOf(t)) if (!s.pain) addSet(out, s.exerciseId, 1);
  return out;
}

/** Fatigue of a session: harder sets weigh more, and painful sets still count. */
function fatigueOf(t: TrainingItem): MuscleSets {
  const out: MuscleSets = {};
  for (const s of setsOf(t)) addSet(out, s.exerciseId, s.rir ? EFFORT[s.rir] : 1);
  return out;
}

/** What one full session of a day gives each muscle that has a weekly target. */
export const DAY_VOLUME: Record<DayType, MuscleSets> = (() => {
  const of = (dayType: DayType) => {
    const v = volumeOf({ dayType, at: new Date(0) });
    return Object.fromEntries(TARGET_MUSCLES.filter((m) => v[m]).map((m) => [m, v[m]])) as MuscleSets;
  };
  return { pull: of("pull"), push: of("push"), legs: of("legs") };
})();

/** Share (0..1) of a full `t.dayType` session that was really done, seen per muscle. */
export function coverage(t: TrainingItem): number {
  const got = volumeOf(t);
  let have = 0;
  let full = 0;
  for (const [m, n] of Object.entries(DAY_VOLUME[t.dayType]) as [Muscle, number][]) {
    const goal = t.deload ? n / 2 : n;
    full += goal;
    have += Math.min(goal, got[m] ?? 0);
  }
  return full ? have / full : 0;
}

/** Sets per muscle in sessions that started in [from, to). */
export function setsBetween(history: TrainingItem[], from: Date, to: Date): MuscleSets {
  const out: MuscleSets = {};
  for (const t of history) {
    if (t.at < from || t.at >= to) continue;
    for (const [m, n] of Object.entries(volumeOf(t)) as [Muscle, number][]) out[m] = (out[m] ?? 0) + n;
  }
  return out;
}

/** Sets per muscle in the `days` up to and including `now`. */
export function setsInLastDays(history: TrainingItem[], now: Date, days: number): MuscleSets {
  return setsBetween(history, new Date(now.getTime() - days * DAY), new Date(now.getTime() + 1));
}

/**
 * Hours a muscle needs after `load` hard sets. Rises quickly for the first sets and
 * then flattens: 2 sets = 17 h, 8 sets = 47 h, 14 sets = 61 h for a large muscle.
 */
export function recoveryHours(load: number, muscle: Muscle): number {
  const max = LARGE.has(muscle) ? 72 : 60;
  return max * (1 - Math.exp(-load / 7.5));
}

/** Hours left until each muscle has recovered. A muscle that is not listed is ready. */
export function hoursLeft(history: TrainingItem[], now: Date): MuscleSets {
  const readyAt: MuscleSets = {};
  const recent = history
    .filter((t) => t.at <= now && now.getTime() - t.at.getTime() < 7 * DAY)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const t of recent) {
    const at = t.at.getTime();
    for (const [m, load] of Object.entries(fatigueOf(t)) as [Muscle, number][]) {
      // Trained again before it was ready: half of what was left is added on top.
      const leftover = Math.max(0, (readyAt[m] ?? 0) - at) / 2;
      readyAt[m] = at + leftover + recoveryHours(load, m) * HOUR;
    }
  }
  const out: MuscleSets = {};
  for (const [m, t] of Object.entries(readyAt) as [Muscle, number][]) {
    const h = (t - now.getTime()) / HOUR;
    if (h > 0) out[m] = h;
  }
  return out;
}

export interface MuscleStatus {
  muscle: Muscle;
  sets: number;
  target: number;
  /** 0 = ready. */
  hoursLeft: number;
}

/** The per-muscle picture behind the recommendation, for the muscles with a target. */
export function muscleStatus(history: TrainingItem[], now: Date): MuscleStatus[] {
  const week = setsInLastDays(history, now, 7);
  const left = hoursLeft(history, now);
  return TARGET_MUSCLES.map((muscle) => ({ muscle, sets: week[muscle] ?? 0, target: WEEKLY_TARGET[muscle]!, hoursLeft: left[muscle] ?? 0 }));
}

/** Sessions per week over the last 14 days. Null while there are less than 2 weeks of data. */
export function sessionsPerWeek(history: TrainingItem[], now: Date): number | null {
  const done = history.filter((t) => t.valid !== false && t.at <= now);
  if (!done.length) return null;
  const first = Math.min(...done.map((t) => t.at.getTime()));
  if (now.getTime() - first < 14 * DAY) return null;
  return done.filter((t) => now.getTime() - t.at.getTime() < 14 * DAY).length / 2;
}

export interface Bonus {
  /** Position in the plan. */
  index: number;
  muscle: Muscle;
}

const MAX_BONUS = 4;

/**
 * Bonus sets (plan 8.5): +1 on small exercises for muscles that stay under their weekly
 * target. Needs 2 weeks of data, and never right after a break of a week or more, or while
 * a deload is the reason that the volume is low.
 */
export function bonusSets(plan: PlanItem[], history: TrainingItem[], now: Date): Bonus[] {
  const freq = sessionsPerWeek(history, now);
  if (freq == null || freq >= 5) return [];
  if (history.some((t) => t.deload && t.at <= now && now.getTime() - t.at.getTime() < 14 * DAY)) return [];
  const last = Math.max(...history.filter((t) => t.valid !== false && t.at <= now).map((t) => t.at.getTime()));
  if (now.getTime() - last >= 7 * DAY) return [];

  const twoWeeks = setsInLastDays(history, now, 14);
  const left = hoursLeft(history, now);
  const short: MuscleSets = {};
  for (const m of TARGET_MUSCLES) if ((left[m] ?? 0) <= NEARLY_READY_H) short[m] = WEEKLY_TARGET[m]! - (twoWeeks[m] ?? 0) / 2;

  const out: Bonus[] = [];
  while (out.length < MAX_BONUS) {
    let best: Bonus | null = null;
    let bestShort = 0;
    plan.forEach((p, index) => {
      const ex = EXERCISES[p.exerciseId];
      if (!ex || ex.category !== "isolation" || p.skipped || out.some((b) => b.index === index)) return;
      for (const muscle of ex.primaryMuscles) {
        const n = short[muscle] ?? 0;
        if (n < 1) continue;
        const share = n / WEEKLY_TARGET[muscle]!;
        if (share > bestShort) {
          bestShort = share;
          best = { index, muscle };
        }
      }
    });
    if (!best) break;
    const b: Bonus = best;
    out.push(b);
    for (const m of EXERCISES[plan[b.index].exerciseId].primaryMuscles) if (short[m] != null) short[m]! -= 1;
  }
  return out;
}

export function applyBonus(plan: PlanItem[], bonus: Bonus[]): PlanItem[] {
  return plan.map((p, i) => (bonus.some((b) => b.index === i) ? { ...p, sets: p.sets + 1, bonusSets: 1 } : p));
}

/** A muscle this close to recovered may be trained again. */
export const NEARLY_READY_H = 8;

/**
 * Average sessions per week when a full-body program would really suit the user better:
 * 6 weeks of steady training at 3 times a week or less. Otherwise null.
 */
export function fullBodyFit(history: TrainingItem[], now: Date): number | null {
  const WEEKS = 6;
  const done = history.filter((t) => t.valid !== false && t.at <= now);
  const ages = done.map((t) => Math.floor((now.getTime() - t.at.getTime()) / (7 * DAY)));
  if (!ages.some((a) => a >= WEEKS)) return null; // not enough history yet
  const recent = ages.filter((a) => a < WEEKS);
  if (new Set(recent).size < WEEKS - 1) return null; // on and off: a rhythm comes first
  const avg = recent.length / WEEKS;
  return avg <= 3 ? avg : null;
}
