// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: () => {} }),
}));

import { db } from "../src/db/db";
import type { Session } from "../src/db/types";
import type { AppUpdate } from "../src/platform/updates";
import { SettingsScreen } from "../src/screens/Settings";

Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
const share = vi.fn(async () => {});
Object.assign(navigator, { share, canShare: () => true });

const session = (id: string): Session => ({
  id, dayType: "push", recommendedDayType: "pull", routineVersion: 6, status: "completed", mode: "normal",
  startedAt: "2026-12-14T10:00:00.000Z", endedAt: "2026-12-14T11:00:00.000Z", plan: [],
  currentStep: { itemIdx: 0, setNo: 1, warmupIdx: 0, phase: "summary" },
});
const ids = async () => (await db.sessions.toArray()).map((s) => s.id);
const click = async (name: string) => {
  const el = await screen.findByRole("button", { name });
  await act(async () => { fireEvent.click(el); });
};
const importFile = async () => {
  const text = JSON.stringify({ app: "gym-buddy", schemaVersion: 1, exportedAt: "2026-12-15T10:00:00.000Z", data: { sessions: [session("new")], setLogs: [] } });
  await screen.findByRole("button", { name: "Import dari file" });
  const input = document.querySelector('input[type="file"]')!;
  await act(async () => { fireEvent.change(input, { target: { files: [{ text: async () => text }] } }); });
  await click("Import");
};

beforeEach(async () => {
  localStorage.clear();
  share.mockClear();
  await db.sessions.clear();
  await db.sessions.put(session("old"));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("import replaces the data without opening the Share Sheet, and can be undone both ways", async () => {
  render(<SettingsScreen update={{ ready: false } as AppUpdate} />);
  await importFile();
  await waitFor(async () => expect(await ids()).toEqual(["new"]));
  expect(share).not.toHaveBeenCalled();
  await click("Kembalikan data sebelum import");
  await click("Kembalikan");
  await waitFor(async () => expect(await ids()).toEqual(["old"]));
  await click("Kembalikan data sebelum import");
  await click("Kembalikan");
  await waitFor(async () => expect(await ids()).toEqual(["new"]));
});

it("falls back to a file when the copy does not fit", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
  render(<SettingsScreen update={{ ready: false } as AppUpdate} />);
  await importFile();
  await waitFor(async () => expect(await ids()).toEqual(["new"]));
  expect(share).toHaveBeenCalledTimes(1);
});
