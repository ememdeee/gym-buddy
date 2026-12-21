import { describe, expect, it } from "vitest";
import { recommendDay, weekStreak, type DayHistoryItem } from "../src/coach/recommendDay";

// Friday 18 Dec 2026, 17:00 local
const FRI = new Date(2026, 11, 18, 17, 0);
const at = (y: number, m: number, d: number, h = 18) => new Date(y, m - 1, d, h, 0);
const h = (dayType: DayItem, date: Date): DayHistoryItem => ({ dayType, at: date });
type DayItem = DayHistoryItem["dayType"];

describe("recommendDay (plan 8.3)", () => {
  it("first time -> Pull", () => {
    const r = recommendDay([], FRI);
    expect(r.dayType).toBe("pull");
    expect(r.kind).toBe("first");
    expect(r.reason).toContain("upper back");
  });

  it("normal week: Pull Mon, Push Wed, today Fri -> Legs", () => {
    const r = recommendDay([h("pull", at(2026, 12, 14)), h("push", at(2026, 12, 16))], FRI);
    expect(r.dayType).toBe("legs");
    expect(r.reason).toBe("Giliran kaki.");
  });

  it("round 2: Pull Mon, Push Tue, Legs Thu, today Sat -> Pull", () => {
    const sat = at(2026, 12, 19, 10);
    const r = recommendDay([h("pull", at(2026, 12, 14)), h("push", at(2026, 12, 15)), h("legs", at(2026, 12, 17))], sat);
    expect(r.dayType).toBe("pull");
    expect(r.reason).toContain("Putaran baru");
  });

  it("12 days off -> start over from Pull", () => {
    const r = recommendDay([h("legs", at(2026, 12, 6))], FRI);
    expect(r.dayType).toBe("pull");
    expect(r.kind).toBe("reset");
    expect(r.reason).toContain("12 hari");
  });

  it("manual picks: Pull Mon, Push Wed, Pull Fri, today Sat -> Legs (balancer)", () => {
    const sat = at(2026, 12, 19, 10);
    const r = recommendDay([h("pull", at(2026, 12, 14)), h("push", at(2026, 12, 16)), h("pull", at(2026, 12, 18, 8))], sat);
    expect(r.dayType).toBe("legs");
    expect(r.kind).toBe("balance");
  });

  it("everything still recovering -> the one rested longest (Push)", () => {
    const tue = at(2026, 12, 15, 7);
    const r = recommendDay([h("push", at(2026, 12, 13, 18)), h("legs", at(2026, 12, 14, 7)), h("pull", at(2026, 12, 14, 19))], tue);
    expect(r.dayType).toBe("push");
    expect(r.kind).toBe("allRecovering");
  });

  it("twice a day: Pull this morning -> Push in the evening", () => {
    const r = recommendDay([h("pull", at(2026, 12, 18, 7))], at(2026, 12, 18, 18));
    expect(r.dayType).toBe("push");
    expect(r.reason).toContain("Pull tadi");
  });

  it("candidate trained < 48h ago is skipped for one that is ready", () => {
    // Legs Wed night, Pull Thu night; today Fri: rotation says Push, fine.
    // Force: Push Thu, Legs Wed, Pull Fri morning -> candidate Push (37h) -> Legs too fresh? Legs Wed 18:00 = 47h -> pick longest.
    const now = at(2026, 12, 18, 17);
    const r = recommendDay([h("legs", at(2026, 12, 15, 18)), h("push", at(2026, 12, 17, 8)), h("pull", at(2026, 12, 18, 7))], now);
    expect(r.dayType).toBe("legs");
  });
});

describe("weekStreak", () => {
  it("counts consecutive Monday-based weeks", () => {
    const hist = [h("pull", at(2026, 12, 14)), h("push", at(2026, 12, 8)), h("legs", at(2026, 12, 1))];
    expect(weekStreak(hist, FRI)).toBe(3);
  });
  it("zero when nothing recent", () => {
    expect(weekStreak([h("pull", at(2026, 11, 1))], FRI)).toBe(0);
  });
});
