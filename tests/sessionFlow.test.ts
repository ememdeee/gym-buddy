import { describe, expect, it } from "vitest";
import { buildPlan } from "../src/coach/plan";
import { buildSummary } from "../src/coach/summary";
import { computeStates } from "../src/coach/history";
import { sessionBuddy } from "../src/mascot/sessionBuddy";
import * as E from "../src/session/engine";
import type { Session } from "../src/db/types";

const START = new Date(2026, 11, 21, 10);

function newSession(): Session {
  const s: Session = {
    id: "s", dayType: "legs", recommendedDayType: "legs", routineVersion: 4, status: "in_progress", mode: "normal",
    startedAt: START.toISOString(),
    plan: buildPlan("legs", "normal", { exerciseSwaps: {}, restMultiplier: 1 }, {}, START),
    currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "warmup" },
  };
  return E.setWeight(E.finishWarmup(s), 60);
}

/** One work set of 8 reps, 40 seconds long, ending at `end`. */
const doSet = (s: Session, end: number, reps = 8, rir: "0" | "1-2" | "3+" = "1-2") =>
  E.saveWorkSet(E.finishWorkSet(E.startSet(s, end - 40_000), end), reps, rir, end + 1000);
const ids = (s: Session) => s.plan.map((p) => p.exerciseId);
/** What a reload does: the session goes through the database as plain data. */
const reload = (s: Session): Session => JSON.parse(JSON.stringify(s));

describe("doing exercises in another order", () => {
  it("'Nanti dulu' does the next exercise first, then comes back to the same set", () => {
    let s = doSet(newSession(), 100_000).session;
    s = E.endRest(s, 200_000, false);
    expect(E.deferTarget(s)).toBe(1);
    s = reload(E.jumpTo(s, 1));
    expect(ids(s).slice(0, 3)).toEqual(["romanian-deadlift", "barbell-back-squat", "leg-press"]);
    expect(s.currentStep).toMatchObject({ itemIdx: 0, setNo: 1, phase: "intro" });
    expect(E.completedWorkSetsBefore(s)).toBe(1); // progress does not go back
    s = E.setWeight(s, 50);
    for (let n = 1; n <= 3; n++) s = doSet(s, 300_000 * n).session;
    expect(E.currentItem(s).exerciseId).toBe("barbell-back-squat");
    expect(s.currentStep).toMatchObject({ itemIdx: 1, setNo: 2 });
    expect(E.currentItem(s).resume).toBeUndefined();
    expect(E.currentItem(s).currentKg).toBe(60);
    expect(E.completedWorkSetsBefore(s)).toBe(4);
    s = E.endRest(s, 2_000_000, false);
    expect(doSet(s, 2_100_000).log.setIndex).toBe(2);
  });

  it("keeps the place in the warm-up sets", () => {
    let s = newSession();
    s.plan[0] = { ...s.plan[0], warmups: [{ weightKg: 30, reps: 8 }, { weightKg: 45, reps: 4 }] };
    s = E.endRest(E.completeWarmupSet(E.startSet(s, 0), 1000).session, 2000, false);
    s = E.jumpTo(E.jumpTo(s, 1), 1);
    expect(E.currentItem(s).exerciseId).toBe("barbell-back-squat");
    expect(s.currentStep).toMatchObject({ setNo: 1, warmupIdx: 1 });
  });

  it("a running rest goes on, without the advice for the other exercise", () => {
    const rest = doSet(newSession(), 100_000, 4, "0").session;
    expect(rest.currentStep.suggestion).toBeDefined();
    const s = E.jumpTo(rest, 3);
    expect(s.currentStep).toMatchObject({ phase: "rest", restNext: "intro", restEndsAt: rest.currentStep.restEndsAt });
    expect(s.currentStep.suggestion).toBeUndefined();
    expect(E.currentItem(s).exerciseId).toBe("leg-curl");
  });

  it("a skipped exercise can be picked up again, one stopped for pain can not", () => {
    let s = doSet(newSession(), 100_000).session;
    s = E.skipCurrentExercise(s, 110_000).session;
    expect(E.itemStatus(s, 0)).toBe("skipped");
    const back = E.jumpTo(s, 0);
    expect(E.currentItem(back)).toMatchObject({ exerciseId: "barbell-back-squat" });
    expect(E.currentItem(back).skipped).toBeUndefined();
    expect(back.currentStep).toMatchObject({ itemIdx: 0, setNo: 2 });
    expect(ids(back)[1]).toBe("romanian-deadlift");

    const hurt = E.reportPain(E.startSet(newSession(), 0), 3, { kind: "skip" }, {}, 1000).session;
    expect(E.canJump(hurt, 0)).toBe(false);
  });

  it("no jumping during a set or to a finished exercise, and no 'later' on the last one", () => {
    let s = newSession();
    expect(E.canJump(E.startSet(s, 0), 2)).toBe(false);
    for (let n = 1; n <= 3; n++) s = doSet(s, 100_000 * n).session;
    expect(E.itemStatus(s, 0)).toBe("done");
    expect(E.canJump(s, 0)).toBe(false);
    while (s.currentStep.itemIdx < s.plan.length - 1) s = E.skipCurrentExercise(s, 0).session;
    expect(E.deferTarget(s)).toBeNull();
  });

  it("can also be chosen during the general warm-up", () => {
    const s = E.jumpTo({ ...newSession(), currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "warmup", workStartedAt: 5 } }, 2);
    expect(s.currentStep).toMatchObject({ phase: "warmup", workStartedAt: 5 });
    expect(E.currentItem(E.finishWarmup(s)).exerciseId).toBe("leg-press");
  });

  it("swapping a half-done exercise keeps its sets and only plans the rest", () => {
    let s = E.jumpTo(doSet(newSession(), 100_000).session, 1);
    s = E.jumpTo(s, 1); // back to squat, set 2
    const r = E.swapExercise(s, "hack-squat", {}, START);
    expect(r.plan[0]).toMatchObject({ exerciseId: "barbell-back-squat", sets: 1 });
    expect(r.plan[1]).toMatchObject({ exerciseId: "hack-squat", sets: 2 });
    expect(r.currentStep).toMatchObject({ itemIdx: 1, setNo: 1, phase: "intro" });
    expect(E.plannedWorkSets(r)).toBe(E.plannedWorkSets(s));
  });

  it("Buddy does not call an exercise finished when it was put off", () => {
    const { session, log } = doSet(newSession(), 100_000);
    const at = session.currentStep.restStartedAt! + 12_000;
    const last = { log, result: "good" as const };
    expect(sessionBuddy({ s: E.jumpTo(session, 1), now: at, last }).say).toBe("restNext");
  });
});

describe("correcting a saved set", () => {
  it("fixes the reps and takes back advice that no longer fits", () => {
    const { session, log } = doSet(newSession(), 100_000, 4, "0");
    expect(session.currentStep.suggestion).toBeDefined();
    const r = E.editSet(reload(session), log, { weightKg: 60, reps: 9, rir: "1-2" });
    expect(r.log).toMatchObject({ id: log.id, reps: 9, rir: "1-2", workEndedAt: log.workEndedAt });
    expect(r.session.plan[0].doneSets).toMatchObject([{ reps: 9, rir: "1-2" }]);
    expect(r.session.currentStep.suggestion).toBeUndefined();
    expect(r.session.currentStep.restEndsAt).toBe(session.currentStep.restEndsAt);
  });

  it("gives advice when the corrected set needs it", () => {
    const { session, log } = doSet(newSession(), 100_000);
    expect(E.editSet(session, log, { weightKg: 60, reps: 4, rir: "0" }).session.currentStep.suggestion?.weightKg).toBe(55);
  });

  it("the next set follows a corrected weight, but not over a choice already made", () => {
    const { session, log } = doSet(newSession(), 100_000);
    expect(E.currentItem(E.editSet(session, log, { weightKg: 50, reps: 8, rir: "1-2" }).session).currentKg).toBe(50);
    const chosen = E.setWeight(session, 65);
    expect(E.currentItem(E.editSet(chosen, log, { weightKg: 50, reps: 8, rir: "1-2" }).session).currentKg).toBe(65);
  });

  it("also works for the last set of the previous exercise", () => {
    let s = newSession();
    let log = doSet(s, 1).log;
    for (let n = 1; n <= 3; n++) ({ session: s, log } = doSet(s, 100_000 * n));
    const note = s.currentStep.coachNote;
    const r = E.editSet(s, log, { weightKg: 60, reps: 10, rir: "0" });
    expect(r.session.plan[0].doneSets![2].reps).toBe(10);
    expect(r.session.currentStep).toMatchObject({ itemIdx: 1, coachNote: note });
  });

  it("'Belum selesai' goes back to the same running set", () => {
    const s = E.finishWorkSet(E.startSet(newSession(), 1000), 5000);
    const back = E.resumeWorkSet(s);
    expect(back.currentStep).toMatchObject({ phase: "running", workStartedAt: 1000, setNo: 1 });
    expect(back.currentStep.workEndedAt).toBeUndefined();
  });
});

it("a session saved by the previous version still opens and can be reordered", () => {
  // No `resume` anywhere, and an earlier exercise without doneSets.
  let s = newSession();
  for (let n = 1; n <= 3; n++) s = doSet(s, 100_000 * n).session;
  s = reload({ ...s, plan: s.plan.map(({ doneSets: _, ...p }) => p) });
  expect(E.completedWorkSetsBefore(s)).toBe(3);
  expect(E.currentItem(E.jumpTo(s, 2)).exerciseId).toBe("leg-press");
  expect(E.completedWorkSetsBefore(E.jumpTo(s, 2))).toBe(3);
});

it("the summary says what happens next for every exercise, also when nothing changes", () => {
  const { session, log } = doSet(newSession(), START.getTime() + 100_000);
  const done = { ...session, status: "completed" as const };
  const sum = buildSummary(done, [{ ...log, sessionId: done.id }], {}, computeStates([done], [log]), new Date(START.getTime() + 200_000));
  expect(sum.increases).toEqual([]);
  expect(sum.next).toMatchObject([{ exerciseId: "barbell-back-squat", fromKg: 60, toKg: 60, trend: "same" }]);
  expect(sum.next![0].reason).not.toBe("");
});

describe("in a deload week", () => {
  const light = (): Session => {
    const s = newSession();
    return { ...s, deload: true, plan: s.plan.map((p) => ({ ...p, sets: 2, deload: true })) };
  };

  it("a corrected set and a swap halfway stay light", () => {
    const { session, log } = doSet(light(), 100_000, 8, "0");
    const r = E.editSet(session, log, { weightKg: 60, reps: 8, rir: "3+" });
    expect(r.session.currentStep.suggestion).toBeUndefined(); // easy is the goal, so no heavier weight
    expect(r.session.currentStep.coachNote).toContain("minggu ringan");
    const back = E.jumpTo(E.jumpTo(session, 1), 1);
    expect(E.swapExercise(back, "hack-squat", {}, START).plan[1]).toMatchObject({ exerciseId: "hack-squat", sets: 1, deload: true });
  });

  it("the summary announces no changes for next time", () => {
    const { session, log } = doSet(light(), START.getTime() + 100_000);
    const sum = buildSummary(session, [{ ...log, sessionId: session.id }], {}, computeStates([session], [log]), new Date(START.getTime() + 200_000));
    expect(sum.next).toEqual([]);
  });
});
