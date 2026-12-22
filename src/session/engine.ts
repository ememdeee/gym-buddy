import { getExercise } from "../data/exercises";
import { ROUTINES } from "../data/routines";
import type { Rir } from "../data/types";
import type { Cursor, PlanItem, Session, SetLog } from "../db/types";
import { makePlanItem, type StateMap } from "../coach/plan";
import { fmtKg, midSessionAdvice } from "../coach/progression";
import { uuid } from "../db/db";

export const WARMUP_REST_SEC = 60;

export function currentItem(s: Session): PlanItem {
  return s.plan[s.currentStep.itemIdx];
}

export function inWarmup(s: Session): boolean {
  const it = currentItem(s);
  return !!it && s.currentStep.warmupIdx < it.warmups.length;
}

function nextItemIdx(s: Session, from: number): number {
  for (let i = from + 1; i < s.plan.length; i++) if (!s.plan[i].skipped) return i;
  return -1;
}

function withCursor(s: Session, patch: Partial<Cursor>, clear: (keyof Cursor)[] = []): Session {
  const c: Cursor = { ...s.currentStep, ...patch };
  for (const k of clear) delete c[k];
  return { ...s, currentStep: c };
}

/** Cursor and plan for opening item `idx`, picking up where it was left. */
function enter(s: Session, idx: number): Session {
  const from = s.plan[idx].resume;
  const plan = s.plan.map((it, i) => {
    if (i !== idx) return it;
    const { resume: _, ...rest } = it;
    return rest;
  });
  return { ...s, plan, currentStep: { ...s.currentStep, itemIdx: idx, setNo: from?.setNo ?? 1, warmupIdx: from?.warmupIdx ?? 0 } };
}

/** Remember how far the current item got, for when it is opened again. */
function leave(s: Session): PlanItem {
  const { setNo, warmupIdx } = s.currentStep;
  const it = currentItem(s);
  return setNo > 1 || warmupIdx > 0 ? { ...it, resume: { setNo, warmupIdx } } : it;
}

function withItem(s: Session, idx: number, patch: Partial<PlanItem>): Session {
  const plan = s.plan.map((it, i) => (i === idx ? { ...it, ...patch } : it));
  return { ...s, plan };
}

export function finishWarmup(s: Session): Session {
  return withCursor(s, { phase: "intro", itemIdx: Math.max(0, nextItemIdx(s, -1)), setNo: 1, warmupIdx: 0 });
}

export function setWeight(s: Session, kg: number | null): Session {
  return withItem(s, s.currentStep.itemIdx, { currentKg: kg });
}

export function startSet(s: Session, now: number): Session {
  return withCursor(s, { phase: "running", workStartedAt: now }, ["suggestion", "coachNote", "alertAt", "transitionNote", "workEndedAt"]);
}

export function finishWorkSet(s: Session, now = Date.now()): Session {
  return withCursor(s, { phase: "log", workEndedAt: now });
}

/** Move past the current item: rest, then the next item's intro, or the summary. */
function afterItem(s: Session, now: number, restSec: number, note: string): { session: Session; done: boolean } {
  const next = nextItemIdx(s, s.currentStep.itemIdx);
  if (next < 0) return { session: s, done: true };
  const moved = withCursor(enter(s, next), { transitionNote: note });
  if (restSec <= 0) return { session: withCursor(moved, { phase: "intro" }, ["restEndsAt", "restStartedAt"]), done: false };
  return {
    session: withCursor(moved, { phase: "rest", restStartedAt: now, restEndsAt: now + restSec * 1000, restTotalSec: restSec, restNext: "intro" }),
    done: false,
  };
}

/** Warm-up set finished: logged with the planned reps, then a short rest. */
export function completeWarmupSet(s: Session, now: number): { session: Session; log: SetLog } {
  const it = currentItem(s);
  const w = it.warmups[s.currentStep.warmupIdx];
  const log: SetLog = {
    id: uuid(),
    sessionId: s.id,
    exerciseId: it.exerciseId,
    setIndex: s.currentStep.warmupIdx + 1,
    isWarmup: true,
    recommendedWeightKg: w.weightKg,
    weightKg: w.weightKg,
    targetRepMin: w.reps,
    targetRepMax: w.reps,
    reps: w.reps,
    rir: null,
    pain: false,
    workStartedAt: new Date(s.currentStep.workStartedAt ?? now).toISOString(),
    workEndedAt: new Date(now).toISOString(),
    restPlannedSec: WARMUP_REST_SEC,
  };
  const session = withCursor(s, {
    warmupIdx: s.currentStep.warmupIdx + 1,
    phase: "rest",
    restStartedAt: now,
    restEndsAt: now + WARMUP_REST_SEC * 1000,
    restTotalSec: WARMUP_REST_SEC,
    restNext: "ready",
    coachNote: s.currentStep.warmupIdx + 1 < it.warmups.length ? "Satu pemanasan beres. Berikutnya sedikit lebih berat." : "Pemanasan beres. Atur napas, set kerja berikutnya.",
  });
  return { session, log };
}

export function skipWarmupSets(s: Session): Session {
  return withCursor(s, { warmupIdx: currentItem(s).warmups.length, phase: "ready" });
}

/** What the coach says after work set `setNo`, the last of `doneSets`. */
function feedback(it: PlanItem, doneSets: NonNullable<PlanItem["doneSets"]>, setNo: number): Pick<Cursor, "coachNote" | "suggestion"> {
  const ex = getExercise(it.exerciseId);
  const { weightKg: kg, rir } = doneSets[doneSets.length - 1];
  // Position in the exercise is setNo, also when an earlier set was skipped.
  const advice = setNo < it.sets ? midSessionAdvice({ sets: doneSets, totalSets: doneSets.length + it.sets - setNo, repMin: it.repMin, repMax: it.repMax, ex, deload: it.deload }) : null;
  const suggestion = advice && (advice.weightKg != null || advice.addRestSec) ? { weightKg: advice.weightKg ?? kg, text: advice.text, addRestSec: advice.addRestSec } : undefined;
  let coachNote: string;
  if (ex.minRir && rir === "0") coachNote = `${ex.name} jangan sampai habis ya, sisakan 1–2 rep biar aman.`;
  else if (advice) coachNote = advice.text;
  else if (it.deload) coachNote = rir === "3+" ? "Pas, masih sisa 3+ rep. Itu target minggu ringan." : "Ini minggu ringan. Set berikutnya stop lebih awal, sisakan 3+ rep.";
  else if (rir === "0" && setNo < it.sets) coachNote = `Set tadi sampai habis. Tetap ${fmtKg(kg)} kg, tapi sisakan 1–2 rep biar set berikutnya kuat.`;
  else coachNote = `Set tadi sisa ${rir === "1-2" ? "1–2" : rir} rep. Beban tetap ${fmtKg(kg)} kg.`;
  return { coachNote, suggestion };
}

/** "Selesai" was tapped too early: back to the running set, the clock never stopped. */
export function resumeWorkSet(s: Session): Session {
  return withCursor(s, { phase: "running" }, ["workEndedAt"]);
}

/** Index of the item that `log` belongs to, or -1. */
function itemOfLog(s: Session, log: SetLog): number {
  const at = new Date(log.workEndedAt).getTime();
  return s.plan.findIndex((it) => it.exerciseId === log.exerciseId && !!it.doneSets?.some((d) => d.endedAt === at));
}

/** Correct a set that was already saved. The coach answers again if it was the last one before this rest. */
export function editSet(s: Session, log: SetLog, patch: { weightKg: number; reps: number; rir: Rir }): { session: Session; log: SetLog } {
  const next: SetLog = { ...log, ...patch };
  const idx = itemOfLog(s, log);
  if (idx < 0) return { session: s, log: next };
  const it = s.plan[idx];
  const at = new Date(log.workEndedAt).getTime();
  const doneSets = it.doneSets!.map((d) => (d.endedAt === at ? { ...d, ...patch } : d));
  // The next set follows a corrected weight, unless another weight was already chosen for it.
  const follow = it.currentKg === log.weightKg;
  const item: PlanItem = { ...it, doneSets, ...(follow ? { currentKg: patch.weightKg } : {}) };
  const session = withItem(s, idx, item);
  const c = s.currentStep;
  const resting = c.phase === "rest" && c.restNext === "ready" && idx === c.itemIdx && log.setIndex === c.setNo - 1;
  if (!resting) return { session, log: next };
  const { coachNote, suggestion } = feedback(item, doneSets, log.setIndex);
  const open = suggestion && (suggestion.addRestSec || suggestion.weightKg !== item.currentKg) ? suggestion : undefined;
  return { session: withCursor(session, { coachNote, suggestion: open }), log: next };
}

/** Save a work set. Returns the new session, the log, and whether the session is done. */
export function saveWorkSet(s: Session, reps: number, rir: Rir, now: number): { session: Session; log: SetLog; done: boolean } {
  const it = currentItem(s);
  const ex = getExercise(it.exerciseId);
  const kg = it.currentKg ?? 0;
  const setNo = s.currentStep.setNo;
  const log: SetLog = {
    id: uuid(),
    sessionId: s.id,
    exerciseId: it.exerciseId,
    setIndex: setNo,
    isWarmup: false,
    recommendedWeightKg: it.recommendedKg,
    weightKg: kg,
    targetRepMin: it.repMin,
    targetRepMax: it.repMax,
    reps,
    rir,
    pain: false,
    workStartedAt: new Date(s.currentStep.workStartedAt ?? now).toISOString(),
    workEndedAt: new Date(s.currentStep.workEndedAt ?? now).toISOString(),
    restPlannedSec: it.restSec,
  };

  const before = it.doneSets ?? [];
  const startedAt = s.currentStep.workStartedAt ?? now;
  const lastEnd = before[before.length - 1]?.endedAt;
  const doneSets = [...before, { weightKg: kg, reps, rir, restSec: lastEnd != null ? Math.max(0, (startedAt - lastEnd) / 1000) : null, endedAt: s.currentStep.workEndedAt ?? now }];
  const { coachNote, suggestion } = feedback(it, doneSets, setNo);

  const logged = withItem(s, s.currentStep.itemIdx, { doneSets });
  if (setNo < it.sets) {
    const session = withCursor(logged, {
      setNo: setNo + 1,
      phase: "rest",
      restStartedAt: now,
      restEndsAt: now + it.restSec * 1000,
      restTotalSec: it.restSec,
      restNext: "ready",
      coachNote,
      suggestion,
    });
    return { session, log, done: false };
  }
  const r = afterItem(logged, now, it.restSec, `${ex.name} beres! ${it.sets} set selesai.`);
  return { session: r.done ? r.session : withCursor(r.session, { coachNote: "Latihan ini beres. Minum dulu, siapkan alat berikutnya." }, ["suggestion"]), log, done: r.done };
}

/** 0 reps: nothing to log. Go straight to the next set, or the next exercise. */
export function skipSet(s: Session, now: number): { session: Session; done: boolean } {
  const it = currentItem(s);
  const setNo = s.currentStep.setNo;
  if (setNo < it.sets) return { session: withCursor(s, { setNo: setNo + 1, phase: "ready", coachNote: `Set ${setNo} dilewati.` }, ["suggestion"]), done: false };
  return afterItem(withCursor(s, {}, ["suggestion", "coachNote"]), now, 0, `${getExercise(it.exerciseId).name} beres!`);
}

export function adjustRest(s: Session, deltaSec: number, now: number): Session {
  const ends = (s.currentStep.restEndsAt ?? now) + deltaSec * 1000;
  return withCursor(s, { restEndsAt: Math.max(now, ends), restTotalSec: Math.max(5, (s.currentStep.restTotalSec ?? 0) + deltaSec) });
}

export function endRest(s: Session, now: number, alert: boolean): Session {
  const next = s.currentStep.restNext ?? "ready";
  return withCursor(s, { phase: next, ...(alert ? { alertAt: now } : {}) }, ["restEndsAt", "restStartedAt", "restTotalSec", ...(alert ? [] : (["alertAt"] as (keyof Cursor)[]))]);
}

export function applySuggestion(s: Session, now: number): Session {
  const sug = s.currentStep.suggestion;
  if (!sug) return s;
  if (sug.addRestSec) return withCursor(adjustRest(s, sug.addRestSec, now), { coachNote: `Oke, istirahat ditambah. Set berikutnya tetap ${fmtKg(sug.weightKg)} kg, sisakan 1–2 rep.` }, ["suggestion"]);
  return withCursor(withItem(s, s.currentStep.itemIdx, { currentKg: sug.weightKg }), { coachNote: `Oke, set berikutnya ${fmtKg(sug.weightKg)} kg.` }, ["suggestion"]);
}

export function dismissSuggestion(s: Session): Session {
  return withCursor(s, {}, ["suggestion"]);
}

function routineBase(s: Session, it: PlanItem) {
  const r = ROUTINES[s.dayType].items.find((x) => x.exerciseId === it.routineExerciseId);
  return {
    routineExerciseId: it.routineExerciseId,
    alternatives: r?.alternativeExerciseIds ?? it.alternatives,
    sets: it.sets,
    repMin: r?.repMin ?? it.repMin,
    repMax: r?.repMax ?? it.repMax,
    restSec: it.restSec,
    warmups: r?.warmups,
  };
}

/** "Ganti": use another exercise for this slot in this session. */
export function swapExercise(s: Session, altId: string, states: StateMap, now: Date, sets?: number): Session {
  const idx = s.currentStep.itemIdx;
  const it = s.plan[idx];
  const base = routineBase(s, it);
  const before = s.currentStep.setNo - 1;
  if (before > 0) {
    // Came back to a half-done exercise: keep its sets as their own slot, the alternative does the rest.
    const alt = makePlanItem(altId, { ...base, sets: sets ?? Math.max(1, it.sets - before) }, states, now, s.deload);
    const plan = [...s.plan.slice(0, idx), { ...it, sets: before }, alt, ...s.plan.slice(idx + 1)];
    return { ...s, plan, currentStep: { ...s.currentStep, itemIdx: idx + 1, setNo: 1, warmupIdx: 0, phase: "intro" } };
  }
  const item = makePlanItem(altId, { ...base, sets: sets ?? it.sets }, states, now, s.deload);
  const plan = s.plan.map((p, i) => (i === idx ? item : p));
  return { ...s, plan, currentStep: { ...s.currentStep, setNo: 1, warmupIdx: 0, phase: "intro" } };
}

export function skipCurrentExercise(s: Session, now: number): { session: Session; done: boolean } {
  const idx = s.currentStep.itemIdx;
  const ex = getExercise(s.plan[idx].exerciseId);
  const marked = withItem(s, idx, { ...leave(s), skipped: true });
  const r = afterItem(marked, now, 0, `${ex.name} dilewati.`);
  return r;
}

/** Where an exercise stands. Everything before the current item is over, so the order of the plan is the order of the day. */
export type ItemStatus = "done" | "skipped" | "now" | "later";

export function itemStatus(s: Session, idx: number): ItemStatus {
  const it = s.plan[idx];
  if (it.skipped) return "skipped";
  return idx < s.currentStep.itemIdx ? "done" : idx === s.currentStep.itemIdx ? "now" : "later";
}

/** Not in the middle of a set, and the exercise is waiting or was only skipped (not stopped for pain). */
export function canJump(s: Session, idx: number): boolean {
  const p = s.currentStep.phase;
  if (p === "running" || p === "log" || p === "summary" || !s.plan[idx]) return false;
  const status = itemStatus(s, idx);
  return status === "later" || (status === "skipped" && !s.plan[idx].painStopped);
}

/**
 * Do exercise `idx` now. It moves to the current place in the plan, and the current one waits
 * right after it with its sets kept. A rest that is running keeps running.
 */
export function jumpTo(s: Session, idx: number): Session {
  if (!canJump(s, idx)) return s;
  const cur = s.currentStep.itemIdx;
  const left = getExercise(currentItem(s).exerciseId).name;
  const { skipped: _, ...target } = s.plan[idx];
  const waiting = s.plan.map((it, i) => (i === cur && !it.skipped ? leave(s) : it));
  const plan = waiting.filter((_it, i) => i !== idx);
  const at = idx < cur ? cur - 1 : cur;
  plan.splice(at, 0, target);
  const opened = enter({ ...s, plan }, at);
  const phase = s.currentStep.phase;
  const patch: Partial<Cursor> = phase === "warmup" ? {} : phase === "rest" ? { restNext: "intro" } : { phase: "intro" };
  if (phase !== "warmup") patch.transitionNote = `${left} nanti, sesudah ini.`;
  return withCursor(opened, patch, ["suggestion", "coachNote", "alertAt"]);
}

/** "Nanti dulu": the machine is busy, so do the next exercise first. null when nothing else is waiting. */
export function deferTarget(s: Session): number | null {
  const next = nextItemIdx(s, s.currentStep.itemIdx);
  return next >= 0 && canJump(s, next) ? next : null;
}

/** "Sakit / nyeri" (plan 10.4). */
export function reportPain(
  s: Session,
  reps: number,
  action: { kind: "skip" } | { kind: "swap"; altId: string },
  states: StateMap,
  now: number,
): { session: Session; log: SetLog | null; done: boolean } {
  const idx = s.currentStep.itemIdx;
  const it = s.plan[idx];
  const ex = getExercise(it.exerciseId);
  const working = !inWarmup(s);
  const log: SetLog | null = working
    ? {
        id: uuid(),
        sessionId: s.id,
        exerciseId: it.exerciseId,
        setIndex: s.currentStep.setNo,
        isWarmup: false,
        recommendedWeightKg: it.recommendedKg,
        weightKg: it.currentKg ?? 0,
        targetRepMin: it.repMin,
        targetRepMax: it.repMax,
        reps,
        rir: null,
        pain: true,
        workStartedAt: new Date(s.currentStep.workStartedAt ?? now).toISOString(),
        workEndedAt: new Date(now).toISOString(),
        restPlannedSec: 0,
      }
    : null;
  const doneSets = working ? s.currentStep.setNo : s.currentStep.setNo - 1;
  const remaining = Math.max(1, it.sets - doneSets);
  const stopped = withItem(s, idx, { painStopped: true, sets: Math.max(doneSets, working ? 1 : 0) });

  if (action.kind === "swap") {
    // Keep the stopped exercise as its own (finished) slot, add the alternative right after it.
    const base = routineBase(s, it);
    const alt = makePlanItem(action.altId, { ...base, sets: remaining }, states, new Date(now), s.deload);
    alt.warmups = [];
    const plan = [...stopped.plan.slice(0, idx + 1), alt, ...stopped.plan.slice(idx + 1)];
    if (doneSets === 0 && !working) plan.splice(idx, 1);
    const altIdx = doneSets === 0 && !working ? idx : idx + 1;
    const session: Session = {
      ...stopped,
      plan,
      currentStep: { ...stopped.currentStep, itemIdx: altIdx, setNo: 1, warmupIdx: 0, phase: "intro", transitionNote: `Ganti ke ${getExercise(action.altId).name}. Mulai ringan dulu ya.` },
    };
    delete session.currentStep.suggestion;
    return { session, log, done: false };
  }
  const marked = doneSets === 0 && !working ? withItem(stopped, idx, { skipped: true }) : stopped;
  const r = afterItem(marked, now, 0, `${ex.name} dihentikan. Kalau nyerinya tajam atau tidak hilang, cek ke dokter atau fisioterapis ya.`);
  return { session: r.session, log, done: r.done };
}

export function plannedWorkSets(s: Session): number {
  return s.plan.filter((p) => !p.skipped).reduce((n, p) => n + p.sets, 0);
}

export function completedWorkSetsBefore(s: Session): number {
  let n = 0;
  for (let i = 0; i < s.currentStep.itemIdx; i++) if (!s.plan[i].skipped) n += s.plan[i].sets;
  // Sets of an exercise that was started and put off.
  for (let i = s.currentStep.itemIdx + 1; i < s.plan.length; i++) if (!s.plan[i].skipped) n += (s.plan[i].resume?.setNo ?? 1) - 1;
  return n + (s.currentStep.setNo - 1);
}
