// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: () => {} }),
}));

import { App } from "../src/app/App";
import { db } from "../src/db/db";

Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
window.scrollTo = () => {};

afterEach(() => cleanup());

const click = async (name: RegExp | string) => {
  const el = await screen.findByRole("button", { name });
  await act(async () => {
    fireEvent.click(el);
  });
};

describe("app smoke test", () => {
  it("runs a first Leg Day set from Home to rest and logs it", async () => {
    window.location.hash = "";
    render(<App />);
    await screen.findByText(/Mau latihan apa hari ini/);
    // The introduction shows once
    await click(/Oke, siap/);
    expect(screen.queryByRole("button", { name: /Oke, siap/ })).toBeNull();
    // First time: coach recommends Pull. Pick Leg.
    expect(screen.getByText("Saran Coach")).toBeTruthy();
    await click(/^Leg/);
    await click(/Mulai Leg Day/);
    await screen.findByText("Leg Day");
    await click(/Mulai Latihan/);
    await screen.findByText(/Pemanasan dulu/);
    // Mute from the workout; the choice is the same one as in Settings
    await click("Matikan suara");
    await waitFor(async () => expect((await db.settings.get("singleton"))?.soundOn).toBe(false));
    await click("Nyalakan suara");
    await waitFor(async () => expect((await db.settings.get("singleton"))?.soundOn).toBe(true));
    await click(/Lewati, langsung latihan/);
    await screen.findByText("Barbell Back Squat");
    expect((screen.getByRole("button", { name: /Isi beban dulu/ }) as HTMLButtonElement).disabled).toBe(true);
    const input = screen.getByLabelText("Beban");
    await act(async () => {
      fireEvent.change(input, { target: { value: "60" } });
    });
    await click(/^Siap$/);
    await screen.findByText("berjalan");
    await click(/Selesai/);
    await screen.findByText(/Berapa rep berhasil/);
    await click(/1–2/);
    await click(/Simpan & Istirahat/);
    await screen.findByText("Istirahat");
    await waitFor(async () => expect(await db.setLogs.count()).toBe(1));
    const log = (await db.setLogs.toArray())[0];
    expect(log.weightKg).toBe(60);
    expect(log.reps).toBe(6);
    expect(log.rir).toBe("1-2");
    // Wrong reps? Fix them from the rest screen, still one log
    await click(/Ubah set tadi/);
    await click(/Tambah rep/);
    await click(/Simpan perubahan/);
    await waitFor(async () => expect((await db.setLogs.toArray()).map((l) => l.reps)).toEqual([7]));
    await click(/^Lewati$/);
    await screen.findByText(/Set 2 dari 3/);
    // "Akhiri" asks first and offers to keep going
    await click(/^Akhiri$/);
    await screen.findByText(/Yakin mau selesai sekarang/);
    await click(/Lanjut latihan/);
    expect(screen.queryByText(/Yakin mau selesai sekarang/)).toBeNull();
    // Do another exercise first, close the app, and come back to it
    await click(/Latihan 1 dari 6/);
    await click(/Leg Press/);
    await screen.findByText("Leg Press", { selector: ".title" });
    await waitFor(async () => expect((await db.sessions.toArray())[0].plan[0].exerciseId).toBe("leg-press"));
    cleanup();
    window.location.hash = "";
    render(<App />);
    await screen.findByText("Leg Press", { selector: ".title" });
    await click(/Latihan 1 dari 6/);
    await screen.findByText(/1 dari 3 set · 7 rep/);
  });

  it("after training today, Home says rest and asks before a second session", async () => {
    await db.sessions.clear();
    await db.setLogs.clear();
    const now = new Date();
    await db.sessions.put({
      id: "today", dayType: "push", recommendedDayType: "push", routineVersion: 4, status: "completed", mode: "normal",
      startedAt: new Date(now.getTime() - 60_000).toISOString(), endedAt: now.toISOString(), plan: [],
      currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" },
    });
    window.location.hash = "";
    render(<App />);
    await screen.findByText(/Push Day hari ini sudah beres/);
    expect(screen.getByText("Besok")).toBeTruthy();
    await click(/Tetap latihan/);
    await screen.findByText(/Yakin mau latihan lagi hari ini/);
    await click(/Istirahat dulu/);
    expect(screen.queryByText(/Yakin mau latihan lagi hari ini/)).toBeNull();
  });

  it("old session data: Pull after a first Push, and the muscle sheet opens", async () => {
    await db.sessions.clear();
    await db.setLogs.clear();
    const start = new Date(Date.now() - 26 * 3_600_000).toISOString();
    await db.sessions.put({
      id: "old", dayType: "push", recommendedDayType: "pull", routineVersion: 4, status: "completed", mode: "normal",
      startedAt: start, endedAt: start, plan: [], currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" },
    });
    await db.setLogs.put({
      id: "l", sessionId: "old", exerciseId: "cable-fly", setIndex: 1, isWarmup: false, recommendedWeightKg: null, weightKg: 10,
      targetRepMin: 12, targetRepMax: 15, reps: 12, rir: "1-2", pain: false, workStartedAt: start, workEndedAt: start, restPlannedSec: 60,
    });
    window.location.hash = "";
    render(<App />);
    await screen.findByText(/Upper back prioritasmu/);
    await screen.findByRole("button", { name: /Mulai Pull Day/ });
    await click(/Lihat kondisi otot/);
    await screen.findByText("Kondisi otot");
    expect(screen.getByText("1/10")).toBeTruthy();
  });

  it("deload: Home offers it, Preview is light, and it can be stopped", async () => {
    await Promise.all([db.sessions.clear(), db.setLogs.clear(), db.settings.clear()]);
    // 7 weeks, every 3 days, last session 2 days ago (synthetic).
    for (let i = 0; i < 17; i++) {
      const t = new Date(Date.now() - (2 + i * 3) * 86_400_000).toISOString();
      await db.sessions.put({
        id: `w${i}`, dayType: "push", recommendedDayType: "push", routineVersion: 4, status: "completed", mode: "normal",
        startedAt: t, endedAt: t, plan: [], currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" },
      });
    }
    window.location.hash = "";
    render(<App />);
    await click(/Oke, deload/);
    await screen.findByText(/Set dan beban sudah aku kurangi/);
    expect(screen.queryByText(/Oke, deload/)).toBeNull();
    cleanup();
    window.location.hash = "#/preview/push";
    render(<App />);
    await screen.findByText("Minggu ringan");
    await click(/Mulai Latihan/);
    await waitFor(async () => expect((await db.sessions.where("status").equals("in_progress").first())?.deload).toBe(true));
    await db.sessions.where("status").equals("in_progress").delete();
    cleanup();
    window.location.hash = "";
    render(<App />);
    await click(/^Akhiri$/);
    await screen.findByText(/Mau latihan apa hari ini|Latihan berikutnya/);
    await waitFor(() => expect(screen.queryByText(/Set dan beban sudah aku kurangi/)).toBeNull());
    expect(screen.queryByText(/Oke, deload/)).toBeNull();
  });

  it("opens history and settings", async () => {
    window.location.hash = "#/history";
    render(<App />);
    await screen.findByText("Riwayat", { selector: ".title" });
    cleanup();
    window.location.hash = "#/settings";
    render(<App />);
    await screen.findByText(/Export backup/);
  });
});
