import type { Session, SetLog } from "../db/types";
import { getExercise } from "../data/exercises";
import { e1rm, fmtKg } from "../coach/progression";
import { shortName, type LineContext, type Situation } from "../coach/messages";
import type { BuddyMood, BuddyReaction } from "./moods";

export type SetResult = "record" | "strong" | "good" | "allOut" | "tough" | "logged" | "pain";

/**
 * How a logged set really went.
 * "logged" is neutral on purpose: exercises with minRir should not be taken to
 * failure, the coach says so there, and Buddy must not cheer for it.
 */
export function judgeSet(log: SetLog, earlier: SetLog[] = [], prevBestE1rm = 0): SetResult {
  if (log.pain) return "pain";
  const ex = getExercise(log.exerciseId);
  if (log.reps < log.targetRepMin) return "tough";
  if (ex.minRir && log.rir === "0") return "logged";
  if (!ex.assisted && prevBestE1rm > 0) {
    // Same rule as the summary screen, against history and the sets of today.
    const best = earlier
      .filter((l) => l.id !== log.id && l.exerciseId === log.exerciseId && !l.isWarmup && !l.pain && l.reps > 0)
      .reduce((m, l) => Math.max(m, e1rm(l.weightKg, l.reps)), prevBestE1rm);
    if (e1rm(log.weightKg, log.reps) > best + 0.01) return "record";
  }
  if (log.rir === "0") return "allOut";
  if (log.reps >= log.targetRepMax) return "strong";
  return "good";
}

const RESULT: Record<SetResult, { mood: BuddyMood; say: Situation; react?: BuddyReaction }> = {
  record: { mood: "celebrate", say: "record", react: "flip" },
  strong: { mood: "proud", say: "setStrong", react: "up" },
  good: { mood: "wave", say: "setGood", react: "nod" },
  allOut: { mood: "tired", say: "setAllOut", react: "down" },
  tough: { mood: "soft", say: "setTough", react: "nod" },
  logged: { mood: "soft", say: "setLogged", react: "nod" },
  pain: { mood: "worried", say: "painAfter" },
};

type ActionKind = "weightUp" | "weightDown" | "weightSet" | "restMore" | "restLess" | "restSkip";
type PlanKind = "swap" | "skip" | "pain";

/** Something the user just did that deserves a line of its own for a few seconds. */
export interface Moment {
  key: string;
  at: number;
  kind: ActionKind;
}

/** Why the exercise changed. Holds for as long as that exercise's intro is open. */
export interface PlanChange {
  key: string;
  kind: PlanKind;
  /** slotOf() the exercise that came in. */
  slot: string;
}

export const slotOf = (s: Session) => `${s.id}-${s.currentStep.itemIdx}-${s.plan[s.currentStep.itemIdx].exerciseId}`;

/** Which way a weight change goes. Assisted machines work the other way round, so stay neutral there. */
export function weightKind(from: number | null, to: number | null, exerciseId: string): ActionKind {
  if (from == null || !to || getExercise(exerciseId).assisted) return "weightSet";
  return to > from ? "weightUp" : to < from ? "weightDown" : "weightSet";
}

const ACTION: Record<ActionKind, { mood?: BuddyMood; say: Situation; react?: BuddyReaction }> = {
  weightUp: { mood: "cheer", say: "weightUp" },
  weightDown: { mood: "idle", say: "weightDown" },
  weightSet: { mood: "idle", say: "weightSet" },
  restMore: { say: "restMore", react: "nod" },
  restLess: { say: "restLess", react: "up" },
  restSkip: { mood: "ready", say: "restSkip", react: "boing" },
};

const PLAN: Record<PlanKind, { mood: BuddyMood; say: Situation; react?: BuddyReaction }> = {
  swap: { mood: "wave", say: "swap", react: "boing" },
  skip: { mood: "idle", say: "skip", react: "nod" },
  pain: { mood: "worried", say: "painAfter" },
};

export const MOMENT_MS = 4500;
const RESULT_MS = 8000;

export interface BuddyState {
  mood: BuddyMood;
  /** Changes only when the line should change, never on a timer tick. */
  key: string;
  say: Situation;
  ctx: LineContext;
  react?: BuddyReaction;
}

/** What Buddy does right now in a running session. Pure: safe to call on every tick. */
export function sessionBuddy(a: {
  s: Session;
  now: number;
  /** Last work set logged in this session, and how it went. */
  last?: { log: SetLog; result: SetResult } | null;
  moment?: Moment | null;
  planChange?: PlanChange | null;
}): BuddyState {
  const { s, now, last, moment, planChange } = a;
  const c = s.currentStep;
  const it = s.plan[c.itemIdx];
  const ex = getExercise(it.exerciseId);
  const warm = c.warmupIdx < it.warmups.length;
  const kgOf = (kg: number | null, e: typeof ex) => (kg == null || kg <= 0 || e.assisted ? undefined : `${fmtKg(kg)} kg`);
  const ctx: LineContext = { ex: shortName(ex), set: c.setNo, sets: it.sets, kg: kgOf(it.currentKg, ex) };
  const at = `${slotOf(s)}-${c.setNo}-${c.warmupIdx}`;
  const isLast = c.setNo >= it.sets;

  if (planChange && c.phase === "intro" && planChange.slot === slotOf(s)) return { ...PLAN[planChange.kind], key: planChange.key, ctx };
  const current = c.phase === "ready" || (c.phase === "rest" && !!moment && moment.at >= (c.restStartedAt ?? 0));
  if (moment && current && now - moment.at < MOMENT_MS) {
    const m = ACTION[moment.kind];
    return { mood: m.mood ?? "rest", say: m.say, react: m.react, key: moment.key, ctx };
  }

  switch (c.phase) {
    case "warmup": {
      const sec = (now - (c.workStartedAt ?? now)) / 1000;
      if (sec >= 300) return { mood: "alert", say: "warmupOver", key: `${s.id}-warm-over`, ctx, react: "boing" };
      return { mood: "ready", say: "warmup", key: `${s.id}-warm-${Math.max(0, Math.floor(sec / 60))}`, ctx };
    }
    case "running":
    case "log": {
      const sec = ((c.phase === "log" ? (c.workEndedAt ?? now) : now) - (c.workStartedAt ?? now)) / 1000;
      const key = `${at}-run-${c.workStartedAt ?? 0}`;
      const mood: BuddyMood = c.phase === "log" ? "idle" : "cheer"; // the log sheet covers him, so no need to hop
      if (sec >= 180) return { mood: "thinking", say: "setVeryLong", key: `${key}-3`, ctx };
      if (warm) return { mood, say: "warmupSet", key, ctx };
      if (sec >= 75) return { mood, say: "setLong", key: `${key}-2`, ctx, react: "boing" };
      if (sec >= 40) return { mood, say: "setMid", key: `${key}-1`, ctx };
      return { mood, say: isLast ? "setRunningLast" : "setRunning", key, ctx };
    }
    case "rest": {
      const started = c.restStartedAt ?? now;
      const since = now - started;
      const left = (c.restEndsAt ?? now) - now;
      const key = `${at}-rest-${started}`;
      const toIntro = c.restNext === "intro";
      // Did this rest follow a work set? (the log is written just before the rest starts)
      const lastEnd = last ? new Date(last.log.workEndedAt).getTime() : 0;
      const fresh = !!last && !warm && (toIntro || last.log.setIndex === c.setNo - 1) && lastEnd <= started + 1000 && started - lastEnd < 30 * 60_000;
      if (left <= 8000 && since > 4000) return { mood: "ready", say: "restEnding", key: `${key}-end`, ctx, react: "nod" };
      const lastCtx: LineContext = last
        ? (() => {
            const e = getExercise(last.log.exerciseId);
            return { ex: shortName(e), set: last.log.setIndex, sets: last.log.setIndex, reps: last.log.reps || undefined, kg: kgOf(last.log.weightKg, e) };
          })()
        : {};
      if (since < RESULT_MS) {
        if (fresh) return { ...RESULT[last!.result], key: `${key}-set-${last!.log.weightKg}x${last!.log.reps}`, ctx: lastCtx };
        if (c.warmupIdx > 0 && !toIntro) return { mood: "wave", say: "warmupSetDone", key: `${key}-w`, ctx, react: "nod" };
      }
      if (toIntro && fresh) {
        // Put off halfway ("Nanti dulu")? Then it is not finished, so do not say so.
        const waiting = s.plan.some((p, i) => i > c.itemIdx && p.exerciseId === last!.log.exerciseId && !p.skipped);
        if (since < RESULT_MS + 12_000 && !waiting) return { mood: "wave", say: "exerciseDone", key: `${key}-done`, ctx: lastCtx, react: "boing" };
        if (since < 60_000 && last) return { mood: "rest", say: "restNext", key: `${key}-next`, ctx: { ex: lastCtx.ex, next: shortName(ex) } };
      }
      const slot = Math.floor(since / 45_000);
      return { mood: "rest", say: slot === 0 ? "rest" : "restLong", key: `${key}-${slot}`, ctx };
    }
    default: {
      // intro and ready
      const alert = c.phase === "ready" && !!c.alertAt && now - c.alertAt < 8000;
      if (alert && !warm) return { mood: "alert", say: "restOver", key: `${at}-over`, ctx, react: "boing" };
      if (warm) return { mood: alert ? "alert" : "ready", say: "warmupSet", key: `${at}-pre`, ctx };
      return { mood: "ready", say: c.setNo === 1 ? "setFirst" : isLast ? "setLast" : "setMiddle", key: `${at}-pre`, ctx };
    }
  }
}
