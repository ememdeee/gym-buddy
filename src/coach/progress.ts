import { EXERCISES } from "../data/exercises";
import type { Exercise } from "../data/types";
import type { Session, SetLog } from "../db/types";
import { exerciseLogs } from "./history";
import { e1rm, type ExerciseSessionLog, type WorkSet } from "./progression";

/**
 * weight: normal lifts, judged by estimated 1RM.
 * assisted: the number is help, so less is harder. No 1RM.
 * reps: never any weight (bands, bodyweight), judged by reps.
 */
export type ProgressMetric = "weight" | "assisted" | "reps";

export interface ProgressPoint {
  sessionId: string;
  date: string;
  /** Hardest weight of the session, and the most reps done with it. */
  weightKg: number;
  reps: number;
  /** Set with the best result, for the readout. null when every set hurt. */
  best: { weightKg: number; reps: number } | null;
  e1rmKg: number | null;
  hadPain: boolean;
  /** Higher is better, comparable within one exercise. null when every set hurt. */
  score: number | null;
  isRecord: boolean;
}

export interface Progress {
  exerciseId: string;
  metric: ProgressMetric;
  /** Oldest first. */
  points: ProgressPoint[];
}

const EPS = 0.01;

function scoreOf(s: WorkSet, metric: ProgressMetric): number {
  if (metric === "reps") return s.reps;
  // Less help always wins, reps break the tie.
  if (metric === "assisted") return -s.weightKg * 1000 + s.reps;
  return e1rm(s.weightKg, s.reps);
}

export function buildProgress(history: ExerciseSessionLog[], ex: Exercise): Progress {
  const sorted = history
    .filter((h) => !h.deload)
    .map((h) => ({ ...h, sets: h.sets.filter((s) => s.reps > 0 || s.pain) }))
    .filter((h) => h.sets.length > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const metric: ProgressMetric = ex.assisted ? "assisted" : sorted.some((h) => h.sets.some((s) => s.weightKg > 0)) ? "weight" : "reps";

  let record: number | null = null;
  const points = sorted.map((h): ProgressPoint => {
    const clean = h.sets.filter((s) => !s.pain && s.reps > 0);
    const shown = clean.length ? clean : h.sets;
    const weights = shown.map((s) => s.weightKg);
    const weightKg = ex.assisted ? Math.min(...weights) : Math.max(...weights);
    const reps = Math.max(...shown.filter((s) => s.weightKg === weightKg).map((s) => s.reps));

    // One rep with almost no help is not progress: prefer sets inside the rep range.
    const inRange = metric === "assisted" ? clean.filter((s) => s.reps >= s.targetRepMin) : clean;
    let best: WorkSet | null = null;
    for (const s of inRange.length ? inRange : clean) if (!best || scoreOf(s, metric) > scoreOf(best, metric)) best = s;
    const score = best ? scoreOf(best, metric) : null;

    let isRecord = false;
    if (score != null && inRange.length) {
      // On an assisted machine only less help is a record, extra reps are not.
      const mark = metric === "assisted" ? -best!.weightKg : score;
      isRecord = record != null && mark > record + EPS;
      record = Math.max(record ?? -Infinity, mark);
    }
    return {
      sessionId: h.sessionId,
      date: h.date,
      weightKg,
      reps,
      best: best && { weightKg: best.weightKg, reps: best.reps },
      e1rmKg: best && metric === "weight" ? e1rm(best.weightKg, best.reps) : null,
      hadPain: h.sets.some((s) => s.pain),
      score,
      isRecord,
    };
  });
  return { exerciseId: ex.id, metric, points };
}

/** Progress of every exercise that was done in a finished session. */
export function progressByExercise(sessions: Session[], logs: SetLog[]): Map<string, Progress> {
  const out = new Map<string, Progress>();
  for (const [id, hist] of exerciseLogs(sessions.filter((s) => s.status !== "in_progress"), logs)) {
    const ex = EXERCISES[id];
    if (!ex) continue;
    const p = buildProgress(hist, ex);
    if (p.points.length) out.set(id, p);
  }
  return out;
}

const STUCK_SESSIONS = 3;
/** A longer break explains the dip by itself. */
const STUCK_MAX_GAP_DAYS = 14;

/** Enough history to say whether an exercise is stuck. */
export function canJudgeStuck(points: ProgressPoint[]): boolean {
  return points.filter((p) => p.score != null).length > STUCK_SESSIONS;
}

/** The last 3 sessions did not beat the one before them. */
export function isStuck(points: ProgressPoint[]): boolean {
  const last = points.filter((p) => p.score != null).slice(-(STUCK_SESSIONS + 1));
  if (last.length <= STUCK_SESSIONS) return false;
  for (let i = 1; i < last.length; i++) {
    if (new Date(last[i].date).getTime() - new Date(last[i - 1].date).getTime() > STUCK_MAX_GAP_DAYS * 86_400_000) return false;
  }
  return Math.max(...last.slice(1).map((p) => p.score!)) <= last[0].score! + EPS;
}
