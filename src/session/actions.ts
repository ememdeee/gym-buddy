import { db, getSettings, uuid } from "../db/db";
import type { Session } from "../db/types";
import type { DayType } from "../data/types";
import { ROUTINES } from "../data/routines";
import { buildPlan } from "../coach/plan";
import { computeStates } from "../coach/history";
import { buildSummary } from "../coach/summary";

export async function loadAll() {
  const [sessions, logs] = await Promise.all([db.sessions.toArray(), db.setLogs.toArray()]);
  return { sessions, logs };
}

export async function createSession(dayType: DayType, recommended: DayType, mode: "normal" | "short", plan?: Session["plan"], deload = false): Promise<Session> {
  const settings = await getSettings();
  const { sessions, logs } = await loadAll();
  // Close any older unfinished session first.
  for (const s of sessions.filter((x) => x.status === "in_progress")) await finishSession(s, new Date());
  const now = new Date();
  const session: Session = {
    id: uuid(),
    dayType,
    recommendedDayType: recommended,
    routineVersion: ROUTINES[dayType].version,
    status: "in_progress",
    mode,
    ...(deload ? { deload: true } : {}),
    startedAt: now.toISOString(),
    plan: plan ?? buildPlan(dayType, mode, settings, computeStates(sessions, logs), now, deload),
    currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "warmup", workStartedAt: now.getTime() },
  };
  await db.sessions.put(session);
  return session;
}

/** Mark finished: completed if at least half the planned work sets were done. */
export async function finishSession(s: Session, endedAt: Date): Promise<Session> {
  const { sessions, logs } = await loadAll();
  const mine = logs.filter((l) => l.sessionId === s.id);
  const before = computeStates(sessions, logs, s.id);
  const others = sessions.filter((x) => x.id !== s.id);
  const after = computeStates([...others, s], logs);
  const summary = buildSummary(s, mine, before, after, endedAt);
  const done: Session = {
    ...s,
    status: summary.setsDone >= summary.setsPlanned / 2 && summary.setsDone > 0 ? "completed" : "abandoned",
    endedAt: endedAt.toISOString(),
    summary,
    currentStep: { ...s.currentStep, phase: "summary" },
  };
  await db.sessions.put(done);
  return done;
}

export async function deleteSession(id: string): Promise<void> {
  await db.transaction("rw", db.sessions, db.setLogs, async () => {
    await db.setLogs.where("sessionId").equals(id).delete();
    await db.sessions.delete(id);
  });
}

/** Recompute a finished session's summary after its sets were edited. */
export async function refreshSummary(id: string): Promise<void> {
  const s = await db.sessions.get(id);
  if (!s || s.status === "in_progress") return;
  const all = await loadAll();
  // Only history up to this session, so "next session" matches what it was then.
  const sessions = all.sessions.filter((x) => x.startedAt <= s.startedAt);
  const ids = new Set(sessions.map((x) => x.id));
  const logs = all.logs.filter((l) => ids.has(l.sessionId));
  const mine = logs.filter((l) => l.sessionId === id);
  const before = computeStates(sessions, logs, id);
  const after = computeStates(sessions, logs);
  const summary = buildSummary(s, mine, before, after, new Date(s.endedAt ?? s.startedAt));
  await db.sessions.put({ ...s, summary });
}
