import { describe, expect, it } from "vitest";
import { addWeeks, reviewDue, weekFromKey, weekKey, weeklyReview, weekMuscles, type MuscleWeek } from "../src/coach/weekly";
import type { DayType } from "../src/data/types";
import type { BodyCheckin, Session, SetLog } from "../src/db/types";

// 2026-12-14 is a Monday.
const START = new Date(2026, 11, 14);
const NOW = new Date(2026, 11, 21, 8);
const day = (n: number, h = 10) => new Date(2026, 11, n, h);

function data(rows: { at: Date; type?: DayType; ex?: string; sets?: [kg: number, reps: number, pain?: boolean][]; status?: Session["status"] }[]) {
  const sessions: Session[] = [];
  const logs: SetLog[] = [];
  rows.forEach((r, i) => {
    const id = `s${i}`;
    sessions.push({ id, dayType: r.type ?? "push", status: r.status ?? "completed", startedAt: r.at.toISOString(), plan: [], summary: { volumeKg: 1000 } } as unknown as Session);
    (r.sets ?? [[50, 8]]).forEach(([weightKg, reps, pain], n) =>
      logs.push({ id: `${id}-${n}`, sessionId: id, exerciseId: r.ex ?? "barbell-bench-press", setIndex: n + 1, isWarmup: false, weightKg, reps, rir: "1-2", pain: !!pain, targetRepMin: 6, targetRepMax: 10 } as unknown as SetLog),
    );
  });
  return { sessions, logs };
}
const review = (d: ReturnType<typeof data>, muscles: MuscleWeek[] = [], checkin: BodyCheckin | null = null, now = NOW) => weeklyReview(d.sessions, d.logs, START, now, checkin, muscles);

describe("weekly review", () => {
  it("counts Monday 00:00 up to the next Monday", () => {
    const r = review(data([{ at: day(13, 23) }, { at: day(14, 0) }, { at: day(20, 23) }, { at: day(21, 0) }]));
    expect(r.sessions).toHaveLength(2);
    expect(r.workSets).toBe(2);
    expect(r.volumeKg).toBe(2000);
  });

  it("lists records and gains against the week before", () => {
    const r = review(data([{ at: day(8), sets: [[50, 8]] }, { at: day(15), sets: [[52.5, 8]] }]));
    expect(r.records.map((x) => x.exerciseId)).toEqual(["barbell-bench-press"]);
    expect(r.gains[0]).toMatchObject({ from: { weightKg: 50 }, to: { weightKg: 52.5 } });
  });

  it("reads less help as a gain, more help not", () => {
    const pull = (kg: number) => data([{ at: day(8), ex: "assisted-pull-up", sets: [[30, 8]] }, { at: day(15), ex: "assisted-pull-up", sets: [[kg, 8]] }]);
    expect(review(pull(25)).gains).toHaveLength(1);
    expect(review(pull(35)).gains).toHaveLength(0);
  });

  it("ignores what happened after the week", () => {
    const r = review(data([{ at: day(8) }, { at: day(15) }, { at: day(22), sets: [[70, 8]] }]), [], null, day(28));
    expect(r.records).toHaveLength(0);
    expect(r.gains).toHaveLength(0);
  });

  it("is honest about thin data", () => {
    const r = review(data([{ at: day(15) }]));
    expect(r).toMatchObject({ firstWeek: true, stuckKnown: false, stuck: [], records: [] });
  });

  it("gives no tip while the week is running", () => {
    expect(review(data([{ at: day(15) }]), [], null, day(16)).tip).toBeNull();
  });
});

describe("sets per muscle in the week", () => {
  it("counts only that week, helpers for half, and no pain sets", () => {
    const d = data([{ at: day(13), sets: [[50, 8]] }, { at: day(14, 0), sets: [[50, 8], [50, 8], [50, 4, true]] }, { at: day(21, 0) }, { at: day(16), status: "in_progress" }]);
    const m = Object.fromEntries(weekMuscles(d.sessions, d.logs, START).map((x) => [x.muscle, x]));
    expect(m.chest).toMatchObject({ sets: 2, target: 10 });
    expect(m.triceps.sets).toBe(1);
    expect(m.upperBack).toMatchObject({ sets: 0, target: 14 });
  });
});

describe("the one tip", () => {
  const chest: MuscleWeek = { muscle: "chest", sets: 6, target: 10 };
  const flat = [2, 7, 11, 15].map((d) => ({ at: day(d) }));

  it("puts pain first", () => {
    expect(review(data([{ at: day(15), sets: [[50, 5, true]] }]), [chest]).tip?.kind).toBe("pain");
  });
  it("is gentle about an empty week", () => {
    expect(review(data([{ at: day(8) }])).tip?.kind).toBe("empty");
  });
  it("suggests the day that trains the muscle that is short", () => {
    expect(review(data([{ at: day(15) }]), [chest]).tip).toMatchObject({ kind: "volume", text: expect.stringMatching(/Dada baru 6 dari 10 set.*Push/) });
    expect(review(data([{ at: day(15), type: "pull" }]), [chest]).tip).toMatchObject({ kind: "sessions", text: expect.stringContaining("Push Day belum") });
  });
  it("uses the check-in only when something is stuck", () => {
    const tired: BodyCheckin = { id: "x", date: "", sleep: "<6" };
    expect(review(data(flat)).tip?.kind).toBe("stuck");
    expect(review(data(flat), [], tired).tip?.kind).toBe("sleep");
    expect(review(data(flat), [], { ...tired, sleep: null, protein: "rarely" }).tip?.kind).toBe("protein");
    expect(review(data([{ at: day(15) }]), [], tired).tip?.kind).toBe("keep");
  });
});

describe("when Home announces it", () => {
  const d = data([{ at: day(15) }]);
  it("shows once per week", () => {
    expect(reviewDue(d.sessions, d.logs, null, NOW)).toBe("2026-12-14");
    expect(reviewDue(d.sessions, d.logs, "2026-12-14", NOW)).toBeNull();
    expect(reviewDue(d.sessions, d.logs, null, day(18))).toBeNull();
  });
  it("still shows after one empty week, then stays quiet", () => {
    expect(reviewDue(d.sessions, d.logs, "2026-12-14", day(28))).toBe("2026-12-21");
    expect(reviewDue(d.sessions, d.logs, "2026-12-21", new Date(2027, 0, 4, 8))).toBeNull();
    expect(reviewDue([], [], null, NOW)).toBeNull();
  });
  it("round-trips week keys, also across the new year", () => {
    expect(weekKey(new Date(2027, 0, 1))).toBe("2026-12-28");
    expect(weekFromKey("2026-12-16")).toEqual(START);
    expect(weekFromKey("abc")).toBeNull();
    expect(weekKey(addWeeks(START, 3))).toBe("2027-01-04");
  });
});
