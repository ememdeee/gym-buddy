// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SOUND_PACKS, SOUNDS, packFor, toSoundPack } from "../src/platform/sounds";
import { finishedSound, savedSetSound } from "../src/session/sounds";
import type { Session } from "../src/db/types";

const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setValueCurveAtTime: vi.fn() });
const node = () => ({ connect: (n: unknown) => n, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), frequency: param(), gain: param(), Q: param(), type: "", buffer: null });

class FakeCtx {
  state = "running";
  currentTime = 0;
  destination = {};
  made = 0;
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {});
  createOscillator = () => (this.made++, node());
  createBufferSource = () => (this.made++, node());
  createGain = node;
  createBiquadFilter = node;
  createBuffer = (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
}

let made: FakeCtx[] = [];
let firstState = "running";
const session = () => (navigator as unknown as { audioSession: { type: string } }).audioSession;
const ON = { soundOn: true, beepOverMusic: false };

beforeEach(() => {
  vi.resetModules();
  vi.useRealTimers();
  made = [];
  firstState = "running";
  (window as unknown as { AudioContext: unknown }).AudioContext = class extends FakeCtx {
    constructor() {
      super();
      this.state = firstState;
      made.push(this);
    }
  };
  (navigator as unknown as { audioSession: { type: string } }).audioSession = { type: "auto" };
});
const load = () => import("../src/platform/audio");

describe("sounds and music", () => {
  it("uses the ambient session by default so music keeps playing", async () => {
    const a = await load();
    a.configureSound(ON);
    a.unlockAudio();
    expect(session().type).toBe("ambient");
  });

  it("uses playback only when the user opts in, and Buddy then stays quiet", async () => {
    const a = await load();
    a.configureSound({ soundOn: true, beepOverMusic: true });
    a.playBuddy();
    expect(made).toHaveLength(0);
    a.unlockAudio();
    expect(session().type).toBe("playback");
  });

  it("makes no sound before a tap", async () => {
    const a = await load();
    a.configureSound(ON);
    a.playSound("restOver");
    expect(made).toHaveLength(0);
  });

  it("touches no audio at all when sound is off or settings are not loaded", async () => {
    const a = await load();
    a.playBuddy();
    a.configureSound({ ...ON, soundOn: false });
    a.unlockAudio();
    a.playSound("restOver");
    a.playBuddy();
    expect(made).toHaveLength(0);
    expect(session().type).toBe("auto");
  });

  it("muting cuts the sound at once, switching on again works", async () => {
    const a = await load();
    a.configureSound(ON);
    a.unlockAudio();
    a.configureSound({ ...ON, soundOn: false });
    expect(made[0].close).toHaveBeenCalled();
    a.configureSound(ON);
    a.unlockAudio();
    a.playSound("saved");
    expect(made).toHaveLength(2);
    expect(made[1].made).toBeGreaterThan(0);
  });

  it("does not pile up ticks while iOS keeps audio suspended", async () => {
    firstState = "suspended";
    const a = await load();
    a.configureSound(ON);
    a.unlockAudio();
    a.playTick(5);
    a.playTick(4);
    await Promise.resolve();
    expect(made[0].resume).toHaveBeenCalled();
    expect(made[0].made).toBe(0);
  });

  it("replaces a context whose clock stands still", async () => {
    vi.useFakeTimers();
    const a = await load();
    a.configureSound(ON);
    a.unlockAudio();
    vi.advanceTimersByTime(5000);
    a.unlockAudio();
    expect(made).toHaveLength(2);
    made[1].currentTime = 5;
    vi.advanceTimersByTime(5000);
    a.unlockAudio();
    expect(made).toHaveLength(2);
  });
});

describe("sound packs", () => {
  it("every pack draws every event", () => {
    for (const pack of Object.values(SOUNDS))
      for (const draw of Object.values(pack)) {
        const c = new FakeCtx();
        draw(c as unknown as AudioContext, {} as AudioNode, 0);
        expect(c.made).toBeGreaterThan(0);
      }
  });

  it("the mix is Lucu with the timer from Profesional, and unknown values fall back to it", () => {
    expect(SOUND_PACKS[0].id).toBe("mix");
    expect(packFor("mix", "tick")).toBe("pro");
    expect(packFor("mix", "restOver")).toBe("pro");
    expect(packFor("mix", "saved")).toBe("lucu");
    expect(packFor("real", "tick")).toBe("real");
    expect(toSoundPack(undefined)).toBe("mix");
    expect(toSoundPack("future")).toBe("mix");
    expect(toSoundPack("pro")).toBe("pro");
  });
});

describe("which sound for what happened", () => {
  it("plays one sound per set and nothing festive after pain", () => {
    expect(savedSetSound({ result: "good", exerciseDone: false, pain: false })).toBe("saved");
    expect(savedSetSound({ result: "good", exerciseDone: true, pain: false })).toBe("exerciseDone");
    expect(savedSetSound({ result: "record", exerciseDone: true, pain: false })).toBe("record");
    expect(savedSetSound({ result: "record", exerciseDone: true, pain: true })).toBe("saved");
  });

  it("the finish sound needs a completed session without pain", () => {
    const s = (status: Session["status"]) => ({ status }) as Session;
    expect(finishedSound(s("completed"), false)).toBe("sessionDone");
    expect(finishedSound(s("completed"), true)).toBeNull();
    expect(finishedSound(s("abandoned"), false)).toBeNull();
  });
});
