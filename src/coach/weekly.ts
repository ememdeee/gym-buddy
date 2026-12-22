import { EXERCISES } from "../data/exercises";
import { MUSCLE_LABEL } from "../data/muscles";
import { DAY_LABEL } from "../data/routines";
import { DAY_TYPES, type DayType, type Muscle } from "../data/types";
import type { BodyCheckin, Session, SetLog } from "../db/types";
import { dayHistory, trainingHistory } from "./history";
import { canJudgeStuck, isStuck, progressByExercise, type ProgressMetric, type ProgressPoint } from "./progress";
import { weekStart } from "./recommendDay";
import { DAY_VOLUME, setsBetween, TARGET_MUSCLES, WEEKLY_TARGET } from "./volume";

/** Weighted work sets of one muscle in the week, next to its target. */
export interface MuscleWeek {
  muscle: Muscle;
  sets: number;
  target: number;
}

export interface WeekRecord {
  exerciseId: string;
  metric: ProgressMetric;
  point: ProgressPoint;
}

export interface WeekGain {
  exerciseId: string;
  metric: ProgressMetric;
  from: { weightKg: number; reps: number };
  to: { weightKg: number; reps: number };
}

export interface WeekTip {
  kind: "empty" | "pain" | "sessions" | "volume" | "sleep" | "protein" | "stuck" | "deload" | "keep";
  text: string;
}

export interface WeeklyReview {
  start: Date;
  /** Monday after, exclusive. */
  end: Date;
  /** The week is still running: numbers are partial, so no tip yet. */
  running: boolean;
  sessions: { dayType: DayType; at: Date }[];
  workSets: number;
  volumeKg: number;
  muscles: MuscleWeek[];
  records: WeekRecord[];
  gains: WeekGain[];
  stuck: string[];
  pain: string[];
  /** First week with training: nothing to compare with. */
  firstWeek: boolean;
  /** At least one exercise has enough sessions to say it is stuck or not. */
  stuckKnown: boolean;
  tip: WeekTip | null;
}

/** Local date of the Monday, "2026-12-14". */
export function weekKey(d: Date): string {
  const m = weekStart(d);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${m.getFullYear()}-${p(m.getMonth() + 1)}-${p(m.getDate())}`;
}

/** Monday 00:00 of a key, or null when it is not a date. */
export function weekFromKey(key: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : weekStart(d);
}

/** Calendar step, so it stays on Monday 00:00 across a clock change. */
export function addWeeks(start: Date, n: number): Date {
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7 * n);
}

/** Sets per muscle of one calendar week, counted by the same code as the day recommendation. */
export function weekMuscles(sessions: Session[], logs: SetLog[], start: Date): MuscleWeek[] {
  const finished = sessions.filter((s) => s.status !== "in_progress");
  const sets = setsBetween(trainingHistory(finished, logs), start, addWeeks(start, 1));
  return TARGET_MUSCLES.map((muscle) => ({ muscle, sets: sets[muscle] ?? 0, target: WEEKLY_TARGET[muscle]! }));
}

/** Week to announce on Home, or null. Quiet when there was no training for two weeks. */
export function reviewDue(sessions: Session[], logs: SetLog[], lastReviewWeek: string | null, now: Date): string | null {
  const thisWeek = weekStart(now);
  const last = addWeeks(thisWeek, -1);
  const key = weekKey(last);
  if (lastReviewWeek != null && lastReviewWeek >= key) return null;
  const from = addWeeks(thisWeek, -2);
  return dayHistory(sessions, logs).some((h) => h.at >= from && h.at < thisWeek) ? key : null;
}

/** The extra session that would fill the most missing sets, and the muscle it helps most. */
function bestExtraDay(muscles: MuscleWeek[]): { day: DayType; low: MuscleWeek } | null {
  let best: { day: DayType; low: MuscleWeek } | null = null;
  let most = 0;
  for (const day of DAY_TYPES) {
    const filled = muscles
      .map((m) => ({ m, n: Math.min(DAY_VOLUME[day][m.muscle] ?? 0, Math.max(0, m.target - m.sets)) }))
      .sort((a, b) => b.n - a.n);
    const total = filled.reduce((sum, f) => sum + f.n, 0);
    if (total > most) {
      most = total;
      best = { day, low: filled[0].m };
    }
  }
  return best;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const num = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

function pickTip(r: Omit<WeeklyReview, "tip">, checkin: BodyCheckin | null, deload: "active" | "offered" | "done" | null): WeekTip {
  const name = (id: string) => EXERCISES[id]?.name ?? id;
  if (r.pain.length) {
    return { kind: "pain", text: `Ada nyeri di ${name(r.pain[0])}. Minggu ini pakai beban lebih ringan atau ganti alatnya. Kalau masih nyeri juga, stop dulu dan periksa ke dokter atau fisioterapis.` };
  }
  if (deload === "active") return { kind: "deload", text: "Kamu lagi di minggu ringan. Set memang lebih sedikit, jadi nggak perlu nambah sesi atau beban dulu." };
  if (deload === "offered") return { kind: "deload", text: "Sudah waktunya minggu ringan. Cek tawaranku di Home, ya." };
  if (!r.sessions.length) return { kind: "empty", text: "Nggak apa-apa, minggu baru mulai dari nol lagi. Targetnya satu sesi dulu, yang penting jalan." };

  // Few sets on purpose, so no "add a session" about that week.
  if (deload === "done") return { kind: "deload", text: "Minggu ringan selesai. Sekarang balik ke set dan beban biasa." };

  const extra = bestExtraDay(r.muscles);
  if (extra && r.sessions.length < 5) {
    const { day, low } = extra;
    // A day that was never trained explains its low muscles by itself.
    if (!r.sessions.some((s) => s.dayType === day)) {
      return { kind: "sessions", text: `${DAY_LABEL[day]} Day belum kebagian. Minggu ini sisipkan satu sesi ${DAY_LABEL[day]}, ya.` };
    }
    return { kind: "volume", text: `${cap(MUSCLE_LABEL[low.muscle])} baru ${num(low.sets)} dari ${num(low.target)} set. Minggu ini coba tambah satu sesi ${DAY_LABEL[day]}.` };
  }
  if (r.stuck.length) {
    if (checkin?.sleep === "<6") return { kind: "sleep", text: `${name(r.stuck[0])} lagi mentok dan tidurmu di bawah 6 jam. Minggu ini coba tidur 30 menit lebih awal dulu.` };
    if (checkin?.protein === "rarely") return { kind: "protein", text: `${name(r.stuck[0])} lagi mentok dan protein masih jarang cukup. Coba tambah satu porsi telur, ayam, atau tempe tiap hari.` };
    return { kind: "stuck", text: `${name(r.stuck[0])} lagi mentok. Pakai beban yang sama, lalu kejar tambahan 1 rep di set pertama saja.` };
  }
  if (extra) return { kind: "volume", text: `${cap(MUSCLE_LABEL[extra.low.muscle])} baru ${num(extra.low.sets)} dari ${num(extra.low.target)} set. Sesimu sudah banyak, jadi cukup jangan lewati latihan untuk otot ini.` };
  return { kind: "keep", text: "Semua target set tercapai. Pertahankan ritmenya, jangan buru-buru nambah." };
}

export function weeklyReview(
  sessions: Session[],
  logs: SetLog[],
  start: Date,
  now: Date,
  checkin: BodyCheckin | null = null,
  muscles: MuscleWeek[] = weekMuscles(sessions, logs, start),
  deload: "active" | "offered" | null = null,
): WeeklyReview {
  const end = addWeeks(start, 1);
  const inWeek = (iso: string) => {
    const t = new Date(iso);
    return t >= start && t < end;
  };
  const valid = dayHistory(sessions, logs).sort((a, b) => a.at.getTime() - b.at.getTime());
  const finished = sessions.filter((s) => s.status !== "in_progress" && inWeek(s.startedAt));
  const ids = new Set(finished.map((s) => s.id));

  const records: WeekRecord[] = [];
  const gains: WeekGain[] = [];
  const stuck: string[] = [];
  const pain: string[] = [];
  let stuckKnown = false;

  for (const [exerciseId, { metric, points }] of progressByExercise(sessions, logs)) {
    const upTo = points.filter((p) => new Date(p.date) < end);
    const week = upTo.filter((p) => inWeek(p.date));
    if (!week.length) continue;
    if (week.some((p) => p.hadPain)) pain.push(exerciseId);

    const record = week.filter((p) => p.isRecord).pop();
    if (record) records.push({ exerciseId, metric, point: record });

    const clean = week.filter((p) => p.score != null);
    const before = upTo.filter((p) => p.score != null && !inWeek(p.date)).pop() ?? (clean.length > 1 ? clean[0] : undefined);
    const latest = clean[clean.length - 1];
    if (before && latest) {
      const harder = metric === "assisted" ? latest.weightKg < before.weightKg : latest.weightKg > before.weightKg;
      const moreReps = latest.weightKg === before.weightKg && latest.reps > before.reps;
      if (harder || moreReps) {
        gains.push({ exerciseId, metric, from: { weightKg: before.weightKg, reps: before.reps }, to: { weightKg: latest.weightKg, reps: latest.reps } });
      }
    }
    if (canJudgeStuck(upTo)) stuckKnown = true;
    if (isStuck(upTo)) stuck.push(exerciseId);
  }

  // Light sessions are not in the progress above, but pain there still matters.
  const light = new Set(finished.filter((s) => s.deload).map((s) => s.id));
  for (const l of logs) if (l.pain && !l.isWarmup && light.has(l.sessionId) && !pain.includes(l.exerciseId)) pain.push(l.exerciseId);

  const base = {
    start,
    end,
    running: now < end,
    sessions: valid.filter((h) => h.at >= start && h.at < end),
    workSets: logs.filter((l) => !l.isWarmup && ids.has(l.sessionId)).length,
    volumeKg: finished.reduce((n, s) => n + (s.summary?.volumeKg ?? 0), 0),
    muscles,
    records,
    gains,
    stuck,
    pain,
    firstWeek: valid.length > 0 && valid[0].at >= start,
    stuckKnown,
  };
  return { ...base, tip: base.running ? null : pickTip(base, checkin, deload ?? (light.size ? "done" : null)) };
}
