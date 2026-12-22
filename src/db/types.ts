import type { DayType, Rir } from "../data/types";
import type { SoundPack } from "../platform/sounds";

export type WorkTimerMode = "countUp" | "countdown";

export interface Settings {
  id: "singleton";
  workTimerMode: WorkTimerMode;
  workTimerSec: number;
  dayPriority: DayType[];
  resetGapDays: number;
  exerciseSwaps: Record<string, string>;
  restMultiplier: number;
  soundOn: boolean;
  /** Timer sounds take over the audio session (pauses music, plays in silent mode). */
  beepOverMusic: boolean;
  /** Which sound effects. Missing in settings and backups from before 0.3.0. */
  soundPack?: SoundPack;
  keepScreenOn: boolean;
  mascotName: string;
  lastBackupAt: string | null;
  /** Monday ("2026-12-14") of the last weekly review that was opened or dismissed. */
  lastReviewWeek: string | null;
  /** Monday of the review whose check-in was skipped. */
  checkinSkippedWeek: string | null;
  /** When the last deload was accepted (plan 9.6). */
  lastDeloadAt?: string | null;
  /** End of the running or last deload, exclusive. */
  deloadUntil?: string | null;
  /** "Nanti dulu": no deload offer before this moment. */
  deloadSnoozedUntil?: string | null;
  schemaVersion: number;
}

export type Phase = "warmup" | "intro" | "ready" | "running" | "log" | "rest" | "summary";

export interface PlanItem {
  exerciseId: string;
  /** Exercise in the routine before any swap. */
  routineExerciseId: string;
  alternatives: string[];
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  warmups: { weightKg: number; reps: number }[];
  recommendedKg: number | null;
  /** Weight that will be used for the next set. null = must be filled in. */
  currentKg: number | null;
  reason: string;
  trend: "up" | "same" | "down" | "new";
  /** How many of `sets` are bonus sets from the coach (plan 8.5). */
  bonusSets?: number;
  /** Work sets done today, for the coach's advice between sets. */
  doneSets?: { weightKg: number; reps: number; rir: Rir | null; restSec: number | null; endedAt: number }[];
  /** Light week: fewer sets, lighter weight, stop with 3+ reps left. */
  deload?: boolean;
  /** Put off halfway: the cursor to continue from. */
  resume?: { setNo: number; warmupIdx: number };
  skipped?: boolean;
  painStopped?: boolean;
}

export interface Suggestion {
  weightKg: number;
  text: string;
  /** Set = offer more rest instead of another weight. */
  addRestSec?: number;
}

export interface Cursor {
  itemIdx: number;
  /** 1-based number of the next (or current) work set. */
  setNo: number;
  /** Index of the next warm-up set of this item. */
  warmupIdx: number;
  phase: Phase;
  workStartedAt?: number;
  workEndedAt?: number;
  restStartedAt?: number;
  restEndsAt?: number;
  restTotalSec?: number;
  coachNote?: string;
  suggestion?: Suggestion;
  /** Message shown at the top of the next intro, e.g. "Bench Press beres!" */
  transitionNote?: string;
  /** Where the rest timer leads. */
  restNext?: "ready" | "intro";
  /** Set when the rest timer ran out, for the "Ayo set 3!" banner. */
  alertAt?: number;
}

export interface SessionSummary {
  durationSec: number;
  volumeKg: number;
  setsDone: number;
  setsPlanned: number;
  prs: { exerciseId: string; weightKg: number; reps: number }[];
  increases: { exerciseId: string; fromKg: number; toKg: number }[];
  /** Every exercise done, with the coach's plan for next time. Missing in older sessions. */
  next?: { exerciseId: string; fromKg: number; toKg: number; trend: "up" | "same" | "down"; reason: string }[];
}

export interface Session {
  id: string;
  dayType: DayType;
  recommendedDayType: DayType;
  routineVersion: number;
  status: "in_progress" | "completed" | "abandoned";
  mode: "normal" | "short";
  /** Done in a deload week: does not count for progression. */
  deload?: boolean;
  startedAt: string;
  endedAt?: string;
  plan: PlanItem[];
  currentStep: Cursor;
  notes?: string;
  summary?: SessionSummary;
}

export interface SetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  setIndex: number;
  isWarmup: boolean;
  recommendedWeightKg: number | null;
  weightKg: number;
  targetRepMin: number;
  targetRepMax: number;
  reps: number;
  rir: Rir | null;
  pain: boolean;
  workStartedAt: string;
  workEndedAt: string;
  restPlannedSec: number;
}

export type Sleep = "<6" | "6-7" | "7-8" | "8+";
export type Protein = "most" | "some" | "rarely";

/** Optional weekly check-in. Every answer may be missing. */
export interface BodyCheckin {
  /** "checkin-" + Monday of the reviewed week, so there is one per week. */
  id: string;
  date: string;
  bodyweightKg?: number | null;
  sleep?: Sleep | null;
  protein?: Protein | null;
}
