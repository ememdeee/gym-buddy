import { EXERCISES } from "../data/exercises";
import type { Session, SessionSummary, SetLog } from "../db/types";
import { belowBar, e1rm, trendOf } from "./progression";
import type { StateMap } from "./plan";

/** A deload session never shows records or "beban naik": it is light on purpose and changes nothing. */
export function buildSummary(session: Session, sessionLogs: SetLog[], before: StateMap, after: StateMap, endedAt: Date): SessionSummary {
  const work = sessionLogs.filter((l) => !l.isWarmup && (l.reps > 0 || l.pain));
  const volumeKg = work.reduce((v, l) => v + l.weightKg * l.reps * (EXERCISES[l.exerciseId]?.weightMode === "perHand" ? 2 : 1), 0);
  const setsPlanned = session.plan.reduce((n, it) => n + it.sets, 0);

  const prs: SessionSummary["prs"] = [];
  const increases: SessionSummary["increases"] = [];
  const next: NonNullable<SessionSummary["next"]> = [];
  const ids = session.deload ? [] : [...new Set(work.map((l) => l.exerciseId))];
  for (const id of ids) {
    const ex = EXERCISES[id];
    if (!ex) continue;
    const prev = before[id];
    if (!ex.assisted && prev && prev.bestE1rmKg > 0) {
      let best: SetLog | null = null;
      for (const l of work) {
        if (l.exerciseId !== id || l.pain || l.reps <= 0 || belowBar(l.weightKg, ex)) continue;
        if (!best || e1rm(l.weightKg, l.reps) > e1rm(best.weightKg, best.reps)) best = l;
      }
      if (best && e1rm(best.weightKg, best.reps) > prev.bestE1rmKg + 0.01) {
        prs.push({ exerciseId: id, weightKg: best.weightKg, reps: best.reps });
      }
    }
    const st = after[id];
    if (st) {
      const trend = trendOf(st.nextWeightKg, st.workingWeightKg, ex);
      next.push({ exerciseId: id, fromKg: st.workingWeightKg, toKg: st.nextWeightKg, trend, reason: st.reason });
      if (trend === "up") increases.push({ exerciseId: id, fromKg: st.workingWeightKg, toKg: st.nextWeightKg });
    }
  }

  return {
    durationSec: Math.max(0, Math.round((endedAt.getTime() - new Date(session.startedAt).getTime()) / 1000)),
    volumeKg: Math.round(volumeKg),
    setsDone: work.length,
    setsPlanned,
    prs,
    increases,
    next,
  };
}
