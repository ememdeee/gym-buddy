import type { DayType } from "../data/types";

export interface DayHistoryItem {
  dayType: DayType;
  at: Date;
}

export interface DayRecommendation {
  dayType: DayType;
  reason: string;
  kind: "first" | "reset" | "rotation" | "balance" | "recovery" | "allRecovering";
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MIN_RECOVERY_H = 48;

export const DAY_SPOKEN: Record<DayType, string> = { pull: "upper back", push: "Push", legs: "kaki" };
const CAP: Record<DayType, string> = { pull: "Pull", push: "Push", legs: "Kaki" };

/**
 * Plan section 8.2. `history` holds only valid sessions (completed, or abandoned
 * with at least half the sets done).
 */
export function recommendDay(
  history: DayHistoryItem[],
  now: Date,
  opts: { order?: DayType[]; resetGapDays?: number } = {},
): DayRecommendation {
  const order = opts.order ?? ["pull", "push", "legs"];
  const resetGapDays = opts.resetGapDays ?? 7;
  const sorted = [...history].filter((h) => h.at <= now).sort((a, b) => a.at.getTime() - b.at.getTime());
  const last = sorted[sorted.length - 1];

  const lastAt = (d: DayType) => {
    for (let i = sorted.length - 1; i >= 0; i--) if (sorted[i].dayType === d) return sorted[i].at;
    return null;
  };
  const hoursSince = (d: DayType) => {
    const t = lastAt(d);
    return t ? (now.getTime() - t.getTime()) / HOUR : Infinity;
  };

  let candidate: DayType;
  let rec: DayRecommendation;

  // Step 1: start over.
  if (!last) {
    candidate = order[0];
    rec = { dayType: candidate, kind: "first", reason: `Kita mulai dari ${DAY_SPOKEN[candidate]}.` };
  } else {
    const gapDays = calendarDaysBetween(last.at, now);
    if (gapDays >= resetGapDays) {
      candidate = order[0];
      rec = { dayType: candidate, kind: "reset", reason: `Udah ${gapDays} hari nih, kita mulai lagi dari ${DAY_SPOKEN[candidate]}.` };
    } else {
      // Step 2: continue the rotation.
      const idx = order.indexOf(last.dayType);
      candidate = order[(idx + 1) % order.length];
      const weekAgo = now.getTime() - 7 * DAY;
      const inWeek = new Set(sorted.filter((h) => h.at.getTime() >= weekAgo).map((h) => h.dayType));
      const missing = order.filter((d) => !inWeek.has(d));
      if (missing.length && inWeek.has(candidate)) {
        candidate = missing[0];
        rec = { dayType: candidate, kind: "balance", reason: `${CAP[candidate]} belum dilatih minggu ini.` };
      } else {
        let reason: string;
        if (now.getTime() - last.at.getTime() < 12 * HOUR) reason = `${CAP[last.dayType]} tadi, sekarang giliran ${CAP[candidate]}.`;
        else if (candidate === order[0]) reason = `Putaran baru, ${DAY_SPOKEN[candidate]} lagi.`;
        else reason = `Giliran ${DAY_SPOKEN[candidate]}.`;
        rec = { dayType: candidate, kind: "rotation", reason };
      }
    }
  }

  // Step 3: recovery check.
  if (hoursSince(candidate) < MIN_RECOVERY_H) {
    const start = order.indexOf(candidate);
    for (let i = 1; i < order.length; i++) {
      const d = order[(start + i) % order.length];
      if (hoursSince(d) >= MIN_RECOVERY_H) {
        return { dayType: d, kind: "recovery", reason: `${CAP[candidate]} masih pemulihan, ${CAP[d]} sudah siap.` };
      }
    }
    const best = [...order].sort((a, b) => hoursSince(b) - hoursSince(a))[0];
    return {
      dayType: best,
      kind: "allRecovering",
      reason: `Semua otot masih pemulihan. Kalau mau latihan, ${CAP[best]} paling siap, atau istirahat dulu juga oke.`,
    };
  }
  return rec;
}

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
