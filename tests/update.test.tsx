// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sw = vi.hoisted(() => ({
  needRefresh: false,
  reg: { waiting: null as null | { postMessage: (m: unknown) => void }, installing: null, update: async () => {} },
}));
vi.mock("virtual:pwa-register/react", async () => {
  const { useEffect } = await import("react");
  return {
    useRegisterSW: (o: { onRegisteredSW: (url: string, r: unknown) => void }) => {
      useEffect(() => o.onRegisteredSW("sw.js", sw.reg), []);
      return { needRefresh: [sw.needRefresh, () => {}], offlineReady: [false, () => {}], updateServiceWorker: () => {} };
    },
  };
});

import { App } from "../src/app/App";

Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
Object.defineProperty(navigator, "serviceWorker", { value: { addEventListener: vi.fn() }, configurable: true });
window.scrollTo = () => {};

const NOTICE = "Versi baru Gym Buddy tersedia";
const post = vi.fn();
const click = async (name: string) => {
  const el = await screen.findByRole("button", { name });
  await act(async () => { fireEvent.click(el); });
};
beforeEach(() => {
  post.mockClear();
  sw.needRefresh = false;
  sw.reg.waiting = null;
  window.location.hash = "#/settings";
});
afterEach(() => cleanup());

it("'Nanti' hides the notice, but Settings keeps an update button that works", async () => {
  sw.needRefresh = true;
  sw.reg.waiting = { postMessage: post };
  render(<App />);
  await screen.findByText(NOTICE);
  await click("Nanti");
  expect(screen.queryByText(NOTICE)).toBeNull();
  await click("Update sekarang");
  expect(post).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
});

it("'Cek update' that finds a version shows the notice and the button right away", async () => {
  render(<App />);
  await screen.findByRole("button", { name: "Cek update" });
  expect(screen.queryByText(NOTICE)).toBeNull();
  sw.reg.waiting = { postMessage: post };
  await click("Cek update");
  await screen.findByText(NOTICE);
  await screen.findByRole("button", { name: "Update sekarang" });
});

it("says so when there is nothing new", async () => {
  render(<App />);
  await click("Cek update");
  await screen.findByText(/Sudah versi terbaru/);
});
