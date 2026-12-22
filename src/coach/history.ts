import { EXERCISES } from "../data/exercises";
import type { Session, SetLog } from "../db/types";
import type { DayHistoryItem } from "./recommendDay";
import { computeState, type ExerciseSessionLog } from "./progression";
import type { StateMap } from "./plan";

export function setsPlanned(s: Session): number {
  return s.plan.reduce((n, it) => n + it.sets, 0);
}

/** Valid for the day rotation: completed, or abandoned with at least half the sets done. */
export function isValidSession(s: Session, workSetsDone: number): boolean {
  if (s.status === "completed") return true;
  if (s.status === "abandoned") return workSetsDone >= setsPlanned(s) / 2;
  return false;
}

export function dayHistory(sessions: Session[], logs: SetLog[]): DayHistoryItem[] {
  const done = new Map<string, number>();
  for (const l of logs) if (!l.isWarmup) done.set(l.sessionId, (done.get(l.sessionId) ?? 0) + 1);
  return sessions
    .filter((s) => isValidSession(s, done.get(s.id) ?? 0))
    .map((s) => ({ dayType: s.dayType, at: new Date(s.startedAt) }));
}

/**
 * Every session with at least one work set, with the sets that were really done. This is
 * what the coach reasons with: skipped exercises and early stops count for what they were.
 */
export function trainingHistory(sessions: Session[], logs: SetLog[]): DayHistoryItem[] {
  const bySession = new Map<string, SetLog[]>();
  for (const l of logs) {
    if (l.isWarmup || l.reps <= 0) continue;
    const arr = bySession.get(l.sessionId);
    if (arr) arr.push(l);
    else bySession.set(l.sessionId, [l]);
  }
  const out: DayHistoryItem[] = [];
  for (const s of sessions) {
    const mine = bySession.get(s.id);
    // A completed session without any logs (should not happen) counts as the normal recipe.
    if (!mine && s.status !== "completed") continue;
    out.push({
      dayType: s.dayType,
      at: new Date(s.startedAt),
      valid: isValidSession(s, mine?.length ?? 0),
      sets: mine?.map((l) => ({ exerciseId: l.exerciseId, rir: l.rir, pain: l.pain })),
      ...(s.deload ? { deload: true } : {}),
    });
  }
  return out;
}

/** Group work sets by exercise, one entry per session. Deload sessions are marked: they do not count for progress. */
export function exerciseLogs(sessions: Session[], logs: SetLog[], excludeSessionId?: string): Map<string, ExerciseSessionLog[]> {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const byKey = new Map<string, ExerciseSessionLog>();
  for (const l of logs) {
    if (l.isWarmup || l.sessionId === excludeSessionId) continue;
    const s = byId.get(l.sessionId);
    if (!s) continue;
    const key = `${l.exerciseId}|${l.sessionId}`;
    let entry = byKey.get(key);
    if (!entry) {
      entry = { sessionId: l.sessionId, date: s.startedAt, sets: [], ...(s.deload ? { deload: true } : {}) };
      byKey.set(key, entry);
    }
    entry.sets.push({
      setIndex: l.setIndex,
      weightKg: l.weightKg,
      reps: l.reps,
      rir: l.rir,
      pain: l.pain,
      targetRepMin: l.targetRepMin,
      targetRepMax: l.targetRepMax,
    });
  }
  const out = new Map<string, ExerciseSessionLog[]>();
  for (const [key, entry] of byKey) {
    const id = key.split("|")[0];
    entry.sets.sort((a, b) => a.setIndex - b.setIndex);
    const arr = out.get(id) ?? [];
    arr.push(entry);
    out.set(id, arr);
  }
  return out;
}

export function computeStates(sessions: Session[], logs: SetLog[], excludeSessionId?: string): StateMap {
  const grouped = exerciseLogs(sessions, logs, excludeSessionId);
  const states: StateMap = {};
  for (const [id, hist] of grouped) {
    const ex = EXERCISES[id];
    if (ex) states[id] = computeState(hist, ex);
  }
  return states;
}
