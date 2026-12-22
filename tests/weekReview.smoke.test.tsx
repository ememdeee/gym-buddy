// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: () => {} }),
}));

import { App } from "../src/app/App";
import { addWeeks, weekKey } from "../src/coach/weekly";
import { weekStart } from "../src/coach/recommendDay";
import { db, getSettings } from "../src/db/db";

Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
window.scrollTo = () => {};

const lastWeek = addWeeks(weekStart(new Date()), -1);
const at = new Date(lastWeek.getTime() + 34 * 3_600_000).toISOString();

beforeEach(async () => {
  await Promise.all([db.sessions.clear(), db.setLogs.clear(), db.settings.clear(), db.bodyCheckins.clear()]);
  await db.sessions.put({
    id: "w", dayType: "push", recommendedDayType: "push", routineVersion: 5, status: "completed", mode: "normal",
    startedAt: at, endedAt: at, plan: [], currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" },
  });
  await db.setLogs.put({
    id: "w1", sessionId: "w", exerciseId: "barbell-bench-press", setIndex: 1, isWarmup: false, recommendedWeightKg: null, weightKg: 50,
    targetRepMin: 6, targetRepMax: 10, reps: 8, rir: "1-2", pain: false, workStartedAt: at, workEndedAt: at, restPlannedSec: 90,
  });
  window.location.hash = "";
});
afterEach(() => cleanup());

const click = async (name: RegExp) => {
  const el = await screen.findByRole("button", { name });
  await act(async () => {
    fireEvent.click(el);
  });
};

it("announces the review once: opening it is enough, and the check-in can be skipped", async () => {
  render(<App />);
  await click(/Review minggu lalu siap/);
  await screen.findByText(/Minggu pertama beres, 1 sesi/);
  await waitFor(async () => expect((await getSettings()).lastReviewWeek).toBe(weekKey(lastWeek)));
  await click(/^Lewati$/);
  await screen.findByRole("button", { name: /Isi check-in singkat/ });
  expect(await db.bodyCheckins.count()).toBe(0);
  await click(/^Home$/);
  await screen.findByText(/Mau latihan apa hari ini/);
  expect(screen.queryByText(/Review minggu lalu siap/)).toBeNull();
});

it("can be dismissed on Home without opening", async () => {
  render(<App />);
  await click(/Tutup review/);
  await waitFor(() => expect(screen.queryByText(/Review minggu lalu siap/)).toBeNull());
});

it("opens the chart from Riwayat with a single session", async () => {
  window.location.hash = "#/history/exercises";
  render(<App />);
  await click(/Barbell Bench Press/);
  await screen.findByText(/Baru satu sesi/);
  await screen.findByRole("group", { name: /Grafik Barbell Bench Press/ });
});
