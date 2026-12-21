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
    // First time: coach recommends Pull. Pick Leg.
    expect(screen.getByText("Saran Coach")).toBeTruthy();
    await click(/^Leg/);
    await click(/Mulai Leg Day/);
    await screen.findByText("Leg Day");
    await click(/Mulai Latihan/);
    await screen.findByText(/Pemanasan dulu/);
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
    await click(/Lewati/);
    await screen.findByText(/Set 2 dari 3/);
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
