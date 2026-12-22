import { MUSCLE_LABEL } from "../data/muscles";
import type { DayType, Muscle } from "../data/types";
import { coverage, DAY_VOLUME, hoursLeft, NEARLY_READY_H, setsInLastDays, WEEKLY_TARGET, type TrainingItem } from "./volume";

/** One past session. Without `sets`, the normal recipe of that day is assumed. */
export type DayHistoryItem = TrainingItem;

export interface DayRecommendation {
  dayType: DayType;
  /** One short sentence for the user. */
  reason: string;
  kind: "first" | "reset" | "rotation" | "balance" | "unfinished" | "volume" | "recovery" | "allRecovering" | "restStreak";
  /** Resting is the advice. `dayType` is then the best choice for who wants to train anyway. */
  rest: boolean;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** From this share of the day's work on, a session counts as "that day was trained". */
const TRAINED_SHARE = 0.35;
/** After this many training days in a row the coach asks for a rest day. */
const MAX_DAYS_IN_ROW = 6;
/** Older than this (or never) counts the same. */
const STALE_CAP_DAYS = 28;
/** Small push for the days the user cares about most, by place in `order`. */
const PRIORITY = [0.25, 0.15, 0];

/** Muscles that must be (nearly) recovered before a day makes sense. */
const MAIN: Record<DayType, Muscle[]> = {
  pull: ["upperBack", "lats"],
  push: ["chest"],
  legs: ["quads", "hamstrings", "glutes"],
};

export const DAY_SPOKEN: Record<DayType, string> = { pull: "upper back", push: "Push", legs: "kaki" };
const CAP: Record<DayType, string> = { pull: "Pull", push: "Push", legs: "Kaki" };

interface DayScore {
  day: DayType;
  score: number;
  ready: boolean;
  waitH: number;
}

/**
 * What to train next (plan 8.2). Each day is scored from the muscles it trains:
 *   how long ago it was trained + how many of its sets are still needed this week + priority.
 * With equal volume this is simply the Pull, Push, Legs rotation.
 */
export function recommendDay(
  history: DayHistoryItem[],
  now: Date,
  opts: { order?: DayType[]; resetGapDays?: number; deload?: boolean } = {},
): DayRecommendation {
  const order = opts.order ?? ["pull", "push", "legs"];
  const resetGapDays = opts.resetGapDays ?? 7;
  const sorted = history.filter((h) => h.at <= now).sort((a, b) => a.at.getTime() - b.at.getTime());
  const valid = sorted.filter((h) => h.valid !== false);
  const last = valid[valid.length - 1];

  const left = hoursLeft(sorted, now);
  const week = setsInLastDays(sorted, now, 7);
  const trainedAt = (d: DayType) => sorted.filter((h) => h.dayType === d && coverage(h) >= TRAINED_SHARE).pop()?.at ?? null;
  const daysSince = (d: DayType) => {
    const t = trainedAt(d);
    return t ? Math.min(STALE_CAP_DAYS, (now.getTime() - t.getTime()) / DAY) : STALE_CAP_DAYS;
  };

  const scores: DayScore[] = order.map((day, i) => {
    let total = 0;
    let needed = 0;
    let fresh = 0;
    for (const [m, n] of Object.entries(DAY_VOLUME[day]) as [Muscle, number][]) {
      total += n;
      needed += Math.min(n, Math.max(0, WEEKLY_TARGET[m]! - (week[m] ?? 0)));
      fresh += n * Math.max(0, 1 - (left[m] ?? 0) / 48);
    }
    const waitH = Math.max(...MAIN[day].map((m) => left[m] ?? 0));
    return {
      day,
      score: daysSince(day) / 7 + needed / total + (PRIORITY[i] ?? 0),
      ready: waitH <= NEARLY_READY_H && fresh / total >= 0.7,
      waitH,
    };
  });
  const ranked = [...scores].sort((a, b) => b.score - a.score); // stable: ties keep `order`

  // Step 1: which day is most needed?
  let pick: DayType;
  let rec: DayRecommendation;
  const gapDays = last ? calendarDaysBetween(last.at, now) : 0;
  if (!last) {
    pick = order[0];
    rec = { dayType: pick, kind: "first", rest: false, reason: `Kita mulai dari ${DAY_SPOKEN[pick]}.` };
  } else if (gapDays >= resetGapDays && !isUsualRhythm(valid, gapDays, resetGapDays)) {
    pick = order[0];
    rec = { dayType: pick, kind: "reset", rest: false, reason: `Udah ${gapDays} hari nih, kita mulai lagi dari ${DAY_SPOKEN[pick]}.` };
  } else {
    pick = ranked[0].day;
    rec = { dayType: pick, rest: false, ...explain(pick) };
  }

  // Step 2: is it recovered? If not, take the most needed day that is.
  const ready = ranked.filter((s) => s.ready).map((s) => s.day);
  if (!ready.length) {
    const best = [...scores].sort((a, b) => a.waitH - b.waitH)[0].day;
    return {
      dayType: best,
      kind: "allRecovering",
      rest: true,
      reason: `Semua otot masih pemulihan. Kalau mau latihan, ${CAP[best]} paling siap, atau istirahat dulu juga oke.`,
    };
  }
  if (!ready.includes(pick)) {
    rec = { dayType: ready[0], kind: "recovery", rest: false, reason: `${CAP[pick]} masih pemulihan, ${CAP[ready[0]]} sudah siap.` };
  }

  // Step 3: a rest day after many days in a row.
  const inRow = trainingDaysInRow(valid, now);
  if (inRow >= MAX_DAYS_IN_ROW) {
    return { ...rec, kind: "restStreak", rest: true, reason: `Kamu sudah latihan ${inRow} hari berturut-turut. Hari ini istirahat dulu ya, habis itu ${CAP[rec.dayType]}.` };
  }
  return rec;

  function explain(day: DayType): Pick<DayRecommendation, "kind" | "reason"> {
    const inWeek = (d: DayType) => daysSince(d) < 7;
    const next = order[(order.indexOf(last.dayType) + 1) % order.length];
    const oldest = order.every((d) => daysSince(d) <= daysSince(day));
    if (now.getTime() - last.at.getTime() < 12 * HOUR && last.dayType !== day) {
      return { kind: "rotation", reason: `${CAP[last.dayType]} tadi, sekarang giliran ${CAP[day]}.` };
    }
    const lastTry = sorted.filter((h) => h.dayType === day).pop();
    if (lastTry && now.getTime() - lastTry.at.getTime() < 7 * DAY && coverage(lastTry) < TRAINED_SHARE) {
      return { kind: "unfinished", reason: `${CAP[day]} terakhir belum tuntas, kita lanjutkan.` };
    }
    if (!inWeek(day) && (day !== next || (day === order[0] && !trainedAt(day)))) {
      return { kind: "balance", reason: day === order[0] ? `${sentence(DAY_SPOKEN[day])} prioritasmu, dan belum dilatih minggu ini.` : `${CAP[day]} belum dilatih minggu ini.` };
    }
    // Never chase missing sets in a deload week.
    if (day === next || oldest || opts.deload) {
      return { kind: "rotation", reason: day === order[0] ? `Putaran baru, ${DAY_SPOKEN[day]} lagi.` : `Giliran ${DAY_SPOKEN[day]}.` };
    }
    const [muscle] = (Object.keys(DAY_VOLUME[day]) as Muscle[]).sort((a, b) => shortShare(b) - shortShare(a));
    return { kind: "volume", reason: `${sentence(MUSCLE_LABEL[muscle])} masih kurang minggu ini, kita kejar.` };
  }

  function shortShare(m: Muscle): number {
    return 1 - (week[m] ?? 0) / WEEKLY_TARGET[m]!;
  }
}

/**
 * Someone who trains about once a week is not "back after a break" every time.
 * Without this they would get the first day of the rotation forever.
 */
function isUsualRhythm(valid: DayHistoryItem[], gapDays: number, resetGapDays: number): boolean {
  if (valid.length < 2 || gapDays >= 2 * resetGapDays) return false;
  const [a, b] = valid.slice(-2);
  return calendarDaysBetween(a.at, b.at) >= resetGapDays;
}

/** Calendar days in a row with a session, ending yesterday (or today). */
function trainingDaysInRow(valid: DayHistoryItem[], now: Date): number {
  const ago = new Set(valid.map((h) => calendarDaysBetween(h.at, now)));
  let n = 0;
  for (let i = ago.has(0) ? 0 : 1; ago.has(i); i++) n++;
  return n;
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Monday 00:00 local time of the week that contains `d`. */
export function weekStart(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - dow);
  return x;
}

/** Weeks in a row (ending this week or last week) with at least one session. */
export function weekStreak(history: DayHistoryItem[], now: Date): number {
  const weeks = new Set(history.map((h) => weekStart(h.at).getTime()));
  let cursor = weekStart(now);
  if (!weeks.has(cursor.getTime())) cursor = new Date(cursor.getTime() - 7 * DAY);
  let n = 0;
  while (weeks.has(cursor.getTime())) {
    n++;
    cursor = new Date(cursor.getTime() - 7 * DAY);
    cursor = weekStart(new Date(cursor.getTime() + 12 * HOUR)); // stay on Monday across DST
  }
  return n;
}

/** Whole calendar days between two moments (local time). */
export function calendarDaysBetween(a: Date, b: Date): number {
  const x = new Date(a); x.setHours(12, 0, 0, 0);
  const y = new Date(b); y.setHours(12, 0, 0, 0);
  return Math.round((y.getTime() - x.getTime()) / DAY);
}
