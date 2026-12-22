import { EXERCISES } from "../data/exercises";
import type { Session, SetLog, Settings } from "../db/types";
import { dayHistory, exerciseLogs } from "./history";
import { missedRepMin } from "./progression";
import { calendarDaysBetween, weekStart } from "./recommendDay";

/** Length of a deload, and of a "Nanti dulu". Today is day 1. */
const DAYS = 7;
/** Training weeks before the coach offers one. */
const WEEKS = 6;
const SESSIONS_PER_WEEK = 2;
/** A gap this long already was the rest a deload would give. */
const BREAK_DAYS = 7;
/** Performance drop: this many exercises missed the bottom of the range twice in a row. */
const MISSED_EXERCISES = 3;
const MISSED_WINDOW_DAYS = 14;

export type DeloadSettings = Pick<Settings, "lastDeloadAt" | "deloadUntil" | "deloadSnoozedUntil">;

export interface DeloadOffer {
  kind: "weeks" | "performance";
  /** One or two short sentences for the user. */
  text: string;
}

const before = (now: Date, iso: string | null | undefined) => iso != null && now < new Date(iso);

function midnightAfter(now: Date, days: number): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toISOString();
}

export function isDeload(settings: DeloadSettings, now: Date): boolean {
  return before(now, settings.deloadUntil);
}

export function startDeload(now: Date): DeloadSettings {
  return { lastDeloadAt: now.toISOString(), deloadUntil: midnightAfter(now, DAYS), deloadSnoozedUntil: null };
}

export function snoozeDeload(now: Date): DeloadSettings {
  return { deloadSnoozedUntil: midnightAfter(now, DAYS) };
}

/** Back to normal early. Without any light session it never happened, so the weeks keep counting. */
export function endDeload(sessions: Session[], settings: DeloadSettings, now: Date): DeloadSettings {
  const from = settings.lastDeloadAt ?? "";
  const used = sessions.some((s) => s.deload && s.startedAt >= from);
  return used ? { deloadUntil: now.toISOString() } : { lastDeloadAt: null, deloadUntil: null, ...snoozeDeload(now) };
}

/** Last day of the running deload, for "sampai Minggu, 27 Des". */
export function lastDeloadDay(settings: DeloadSettings): Date {
  return new Date(new Date(settings.deloadUntil!).getTime() - 1);
}

/** Should the coach offer a light week now (plan 9.6)? */
export function deloadOffer(sessions: Session[], logs: SetLog[], settings: DeloadSettings, now: Date): DeloadOffer | null {
  if (isDeload(settings, now) || before(now, settings.deloadSnoozedUntil)) return null;
  const finished = sessions.filter((s) => s.status !== "in_progress" && new Date(s.startedAt) <= now);

  // Everything up to the last deload is done with. The flag also covers an import without settings.
  let since = settings.deloadUntil ? new Date(settings.deloadUntil).getTime() || 0 : 0;
  for (const s of finished) if (s.deload) since = Math.max(since, new Date(s.startedAt).getTime() + 1);
  const days = dayHistory(finished, logs)
    .map((h) => h.at)
    .filter((at) => at.getTime() >= since)
    .sort((a, b) => a.getTime() - b.getTime());
  if (!days.length || calendarDaysBetween(days[days.length - 1], now) >= BREAK_DAYS) return null;
  let first = 0;
  for (let i = 1; i < days.length; i++) if (calendarDaysBetween(days[i - 1], days[i]) >= BREAK_DAYS) first = i;
  const start = days[first];

  const missed = missedExercises(finished.filter((s) => new Date(s.startedAt) >= start), logs, now);
  if (missed >= MISSED_EXERCISES) {
    return { kind: "performance", text: `${missed} latihan belum sampai target dua sesi berturut-turut. Badanmu kayaknya capek, kita ringan dulu seminggu ya?` };
  }

  // Only weeks that are over: the offer then comes at the start of a new week.
  const thisWeek = weekStart(now).getTime();
  const perWeek = new Map<number, number>();
  for (const at of days.slice(first)) {
    const w = weekStart(at).getTime();
    if (w < thisWeek) perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }
  const weeks = [...perWeek.values()].filter((n) => n >= SESSIONS_PER_WEEK).length;
  return weeks >= WEEKS ? { kind: "weeks", text: `Udah ${weeks} minggu latihan rutin. Minggu ini kita ringan dulu ya?` } : null;
}

/** Exercises whose last two sessions both missed the target, both in the last two weeks. */
function missedExercises(sessions: Session[], logs: SetLog[], now: Date): number {
  let n = 0;
  for (const [id, hist] of exerciseLogs(sessions, logs)) {
    const ex = EXERCISES[id];
    if (!ex) continue;
    const last = hist.sort((a, b) => a.date.localeCompare(b.date)).slice(-2);
    if (last.length === 2 && last.every((h) => calendarDaysBetween(new Date(h.date), now) <= MISSED_WINDOW_DAYS && missedRepMin(h, ex))) n++;
  }
  return n;
}

/** What the weekly review must not contradict. */
export function deloadStatus(sessions: Session[], logs: SetLog[], settings: DeloadSettings, now: Date): "active" | "offered" | null {
  if (isDeload(settings, now)) return "active";
  return deloadOffer(sessions, logs, settings, now) ? "offered" : null;
}
