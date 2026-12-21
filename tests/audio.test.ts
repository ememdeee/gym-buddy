// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

class FakeCtx {
  state = "running";
  currentTime = 0;
  destination = {};
  resume = vi.fn();
  close = vi.fn(() => Promise.resolve());
  createOscillator() {
    return { type: "", frequency: { value: 0 }, connect: (n: unknown) => n, start: vi.fn(), stop: vi.fn() };
  }
  createGain() {
    const g = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (n: unknown) => n };
    return g;
  }
}

beforeEach(() => {
  vi.resetModules();
  (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(() => new FakeCtx());
  (navigator as unknown as { audioSession: { type: string } }).audioSession = { type: "auto" };
});

describe("timer sounds and music", () => {
  it("uses the ambient session by default so music keeps playing", async () => {
    const a = await import("../src/platform/audio");
    a.setSoundEnabled(true);
    a.unlockAudio(false);
    expect((navigator as unknown as { audioSession: { type: string } }).audioSession.type).toBe("ambient");
  });

  it("uses playback only when the user opts in", async () => {
    const a = await import("../src/platform/audio");
    a.setSoundEnabled(true);
    a.unlockAudio(true);
    expect((navigator as unknown as { audioSession: { type: string } }).audioSession.type).toBe("playback");
  });

  it("touches no audio at all when sound is off", async () => {
    const a = await import("../src/platform/audio");
    a.setSoundEnabled(false);
    a.unlockAudio(false);
    a.ding();
    expect(window.AudioContext).not.toHaveBeenCalled();
    expect((navigator as unknown as { audioSession: { type: string } }).audioSession.type).toBe("auto");
  });
});
