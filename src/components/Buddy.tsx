import { memo, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { FIDGET_COUNT, Jelly, playBlink, playFidget, playReaction, playTails } from "../mascot/motion";
import { LOOKS, REACTION, type BuddyMood, type BuddyReaction, type Eyes, type Face, type Fx, type Mouth, type Part } from "../mascot/moods";
import armL from "../mascot/art/arm-l.webp";
import armR from "../mascot/art/arm-r.webp";
import barbell from "../mascot/art/barbell.webp";
import bodyArt from "../mascot/art/body.webp";
import bottle from "../mascot/art/bottle.webp";
import chin from "../mascot/art/chin.webp";
import nubL from "../mascot/art/nub-l.webp";
import nubR from "../mascot/art/nub-r.webp";
import tailsArt from "../mascot/art/tails.webp";
import worry from "../mascot/art/worry.webp";
import { playBuddy } from "../platform/audio";
import "../mascot/buddy.css";

export type { BuddyMood, BuddyReaction } from "../mascot/moods";
/** What the user did to Buddy directly. */
export type BuddyPlay = "tap" | "flip" | "dizzy" | "pet" | "drag";

/** Drawn behind the body, then in front of it. All pictures share one canvas, so they line up. */
const BACK: [Part, string][] = [["armL", armL], ["armR", armR], ["barbell", barbell]];
const FRONT: [Part, string][] = [["nubL", nubL], ["nubR", nubR], ["chin", chin], ["worry", worry], ["bottle", bottle]];

const INK = "#33211F";
const FIDGET_MOODS = new Set<BuddyMood>(["idle", "wave", "soft", "ready", "proud"]);

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface BuddyProps {
  mood?: BuddyMood;
  size?: number;
  label?: string;
  /** Played once each time `reactKey` changes. */
  react?: BuddyReaction;
  reactKey?: string | number;
  /** No jokes and no tricks: used around pain. A tap only gives a gentle nod. */
  calm?: boolean;
  onPlay?: (kind: BuddyPlay) => void;
}

/** Buddy, the grey mochi coach with a yellow headband. Pictures from scripts/buddy-art, face in SVG (viewBox 0 0 124 110). */
export const Buddy = memo(function Buddy({ mood = "idle", size = 160, label, react, reactKey, calm: calmProp, onPlay }: BuddyProps) {
  const look = LOOKS[mood];
  const calm = calmProp || mood === "worried";

  const root = useRef<HTMLSpanElement>(null);
  const fx = useRef<HTMLSpanElement>(null);
  const pull = useRef<HTMLSpanElement>(null);
  const lids = useRef<SVGGElement>(null);
  const tails = useRef<HTMLImageElement>(null);
  const jelly = useRef<Jelly | null>(null);
  const [face, setFace] = useState<(Face & { fx?: Fx }) | null>(null);
  const faceTimer = useRef(0);
  // No floating face while the body picture is still loading.
  const [loaded, setLoaded] = useState(false);
  const [awake, setAwake] = useState(true);
  const cb = useRef(onPlay);
  cb.current = onPlay;

  const showFace = (f: Face & { fx?: Fx }, ms: number) => {
    clearTimeout(faceTimer.current);
    setFace(f);
    if (ms) faceTimer.current = window.setTimeout(() => setFace(null), ms);
  };
  const play = (kind: BuddyReaction, dir = 1) => {
    const r = REACTION[kind];
    if (r) showFace(r, r.ms);
    if (reducedMotion() || !fx.current) return;
    playReaction(fx.current, kind, dir);
    if (tails.current) playTails(tails.current);
  };

  // Mood changes get a soft squash, which also hides the switch between loops.
  const lastMood = useRef(mood);
  const lastReact = useRef<string | number | undefined>(undefined);
  useEffect(() => () => {
    clearTimeout(faceTimer.current);
    jelly.current?.stop();
    lastReact.current = undefined; // StrictMode mounts twice: play again, so the face timer restarts too
  }, []);
  useEffect(() => {
    const moodChanged = lastMood.current !== mood;
    lastMood.current = mood;
    if (reactKey != null && reactKey !== lastReact.current) {
      lastReact.current = reactKey;
      if (react) return play(react);
    }
    if (moodChanged) play("pop");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, reactKey]);

  // Stand still when nobody can see it: page hidden or scrolled away.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let inView = true;
    const update = () => setAwake(inView && !document.hidden);
    const io = typeof IntersectionObserver === "function"
      ? new IntersectionObserver((e) => {
          inView = e[e.length - 1].isIntersecting;
          update();
        })
      : null;
    io?.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  // Blinks and little fidgets at uneven times.
  useEffect(() => {
    if (!awake || reducedMotion()) return;
    let blink = 0;
    let fidget = 0;
    const nextBlink = () => {
      blink = window.setTimeout(() => {
        if (lids.current) playBlink(lids.current);
        nextBlink();
      }, 2200 + Math.random() * 3800);
    };
    const nextFidget = () => {
      fidget = window.setTimeout(() => {
        if (fx.current && !fx.current.getAnimations?.().length) {
          playFidget(fx.current, Math.floor(Math.random() * FIDGET_COUNT), Math.random() < 0.5 ? -1 : 1);
          if (tails.current) playTails(tails.current);
        }
        nextFidget();
      }, 7000 + Math.random() * 8000);
    };
    nextBlink();
    if (FIDGET_MOODS.has(mood) && size >= 48) nextFidget();
    return () => {
      clearTimeout(blink);
      clearTimeout(fidget);
    };
  }, [awake, mood, size]);

  // Eyes follow the finger anywhere on the screen, then drift back.
  const [gx, gy] = look.gaze ?? [0, 0];
  useEffect(() => {
    const el = root.current;
    if (!el || !awake) return;
    const set = (x: number, y: number) => {
      el.style.setProperty("--gx", x.toFixed(2));
      el.style.setProperty("--gy", y.toFixed(2));
    };
    set(gx, gy);
    let raf = 0;
    let back = 0;
    let px = 0;
    let py = 0;
    const follow = (x: number, y: number) => {
      px = x;
      py = y;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = el.getBoundingClientRect();
        const dx = px - (r.left + r.width / 2);
        const dy = py - (r.top + r.height * 0.63);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 90);
        set((dx / d) * 4.5 * k, (dy / d) * 3.5 * k);
      });
      clearTimeout(back);
      back = window.setTimeout(() => set(gx, gy), 1600);
    };
    const onPointer = (e: PointerEvent) => follow(e.clientX, e.clientY);
    // Pointer events stop once the page starts scrolling; touch events keep going.
    const onTouch = (e: TouchEvent) => e.touches[0] && follow(e.touches[0].clientX, e.touches[0].clientY);
    window.addEventListener("pointerdown", onPointer, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(back);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchmove", onTouch);
    };
  }, [awake, gx, gy]);

  // ---- Direct play ----
  const press = useRef<{ id: number; x: number; y: number; mode: "press" | "pet" | "drag"; far: number; timer: number } | null>(null);
  const taps = useRef({ n: 0, at: 0, busyUntil: 0 });

  const down = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (press.current || e.button > 0) return;
    if (pull.current && !jelly.current) jelly.current = new Jelly(pull.current);
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: "press" as const, far: 0, timer: 0 };
    p.timer = window.setTimeout(() => {
      const now = press.current;
      if (!now || now.mode !== "press" || calm) return;
      now.mode = "pet";
      showFace(REACTION.pet!, 0);
      if (!reducedMotion()) jelly.current?.to(0, 0, 1);
      cb.current?.("pet");
    }, 420);
    press.current = p;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* the finger is already gone */
    }
    if (!reducedMotion()) jelly.current?.to(0, 0, calm ? 0.15 : 0.45);
  };

  const move = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId || calm) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    const d = Math.hypot(dx, dy);
    if (p.mode !== "drag") {
      if (d < (p.mode === "pet" ? 22 : 9)) return;
      p.mode = "drag";
      clearTimeout(p.timer);
      showFace({ eyes: "wide", mouth: "o" }, 0);
    }
    p.far = Math.max(p.far, d);
    // Rubber band: the further, the harder it gets.
    const give = d / (d + size * 0.55) / (d || 1);
    if (!reducedMotion()) jelly.current?.to(dx * give, dy * give, 0);
  };

  const end = (e: ReactPointerEvent<HTMLSpanElement>, cancelled: boolean) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    clearTimeout(p.timer);
    jelly.current?.to(0, 0, 0);
    if (p.mode === "pet") return play("pet");
    if (p.mode === "drag") {
      if (p.far < 20) return setFace(null);
      play("drag");
      cb.current?.("drag");
      return;
    }
    if (cancelled) return;
    if (calm) return play("nod");

    const now = performance.now();
    const t = taps.current;
    t.n = now - t.at < 650 ? t.n + 1 : 1;
    t.at = now;
    if (now < t.busyUntil) return;
    playBuddy();
    if (t.n >= 7) {
      t.n = 0;
      t.busyUntil = now + 2300;
      play("dizzy", Math.random() < 0.5 ? -1 : 1);
      cb.current?.("dizzy");
    } else if (t.n === 3) {
      t.busyUntil = now + 700;
      play("flip", Math.random() < 0.5 ? -1 : 1);
      cb.current?.("flip");
    } else {
      // Poked on the side: lean away from the finger. In the middle: giggle or jump.
      const r = root.current!.getBoundingClientRect();
      const side = (e.clientX - r.left) / r.width - 0.5;
      if (Math.abs(side) > 0.24) play("lean", side < 0 ? 1 : -1);
      else play(Math.random() < 0.55 ? "giggle" : "boing", Math.random() < 0.5 ? -1 : 1);
      cb.current?.("tap");
    }
  };

  const shown: Face = face ?? look;
  const effect = face ? face.fx : look.fx;
  const on = (yes: boolean) => (yes ? "v on" : "v");
  const eyes = (k: Eyes) => on(shown.eyes === k);
  const mouth = (k: Mouth) => on(shown.mouth === k);
  const line = { fill: "none", stroke: INK, strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const part = ([name, src]: [Part, string]) => (
    <img key={name} src={src} alt="" draggable={false} className={`art part ${name} ${look.parts.includes(name) ? "on" : ""} ${name === "armL" || name === "armR" ? (look.arms ?? "") : ""}`} />
  );

  return (
    <span
      ref={root}
      className={`buddy loop-${look.loop} ${awake ? "" : "still"} ${loaded ? "" : "loading"}`}
      data-mood={mood}
      role="img"
      aria-label={label ?? "Buddy, coach kamu"}
      style={{ width: size, height: (size * 110) / 124, fontSize: size / 10 }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => end(e, false)}
      onPointerCancel={(e) => end(e, true)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="b-ground" />
      <span className="b-loop">
        <span className="b-fx" ref={fx}>
          <span className="b-pull" ref={pull}>
            <span className="b-breathe">
              <img src={tailsArt} alt="" draggable={false} className="art b-tails" ref={tails} />
              {BACK.map(part)}
              <img src={bodyArt} alt="" draggable={false} className="art" ref={(el) => { if (el?.complete) setLoaded(true); }} onLoad={() => setLoaded(true)} onError={() => setLoaded(true)} />
              <svg className="bl" viewBox="0 0 124 110" aria-hidden="true">
                <g className="b-face">
                  <g className={on(shown.brows === "fierce")}><path d="M41.6 53.4L48.4 55.2M78.4 53.4L71.6 55.2" {...line} /></g>
                  <g className={on(shown.brows === "worry")}><path d="M41.8 55.4L48 53M78.2 55.4L72 53" {...line} strokeWidth="1.7" /></g>
                  <g className="b-gaze">
                    <g className="b-lids" ref={lids}>
                      <g className={eyes("open")}>{EYES.map((x) => <Bead key={x} x={x} rx={3.65} ry={3.95} />)}</g>
                      <g className={eyes("wide")}>{EYES.map((x) => <Bead key={x} x={x} rx={4.4} ry={4.9} />)}</g>
                    </g>
                  </g>
                  <g className={eyes("happy")}><path d="M42.6 62Q46.200 56.200 49.800 62M70.200 62Q73.800 56.200 77.400 62" {...line} /></g>
                  <g className={eyes("closed")}><path d="M42.6 60Q46.200 63.800 49.800 60M70.200 60Q73.800 63.800 77.400 60" {...line} /></g>
                  <g className={eyes("squeeze")}><path d="M43 57.800L48.800 60.500L43 63.200M77 57.800L71.200 60.500L77 63.200" {...line} /></g>
                  <g className={eyes("dizzy")}>
                    {EYES.map((x) => <path key={x} transform={`translate(${x} 60.5) scale(.8)`} d="M0 0a1.6 1.6 0 0 1 3 1a3.6 3.6 0 0 1-6.6-1.4a5.4 5.4 0 0 1 9.6-2.4" {...line} />)}
                  </g>
                  <g className="b-mouth">
                    <g className={mouth("smile")}><path d="M55.800 65.300Q57.900 68.900 60 65.700Q62.100 68.900 64.200 65.300" {...line} strokeWidth="1.7" /></g>
                    <g className={mouth("cat")}><path d="M54.800 65Q57.400 70 60 65.800Q62.600 70 65.200 65" {...line} /></g>
                    <g className={mouth("small")}><path d="M57.200 66Q60 68 62.800 66" {...line} strokeWidth="1.7" /></g>
                    <g className={mouth("grin")}>
                      <path d="M55.400 65H64.600Q64.200 72 60 72Q55.800 72 55.400 65Z" fill="#4C1519" stroke={INK} strokeWidth="1.300" strokeLinejoin="round" />
                      <path d="M57 70.300Q60 67.600 63 70.300Q61.900 71.500 60 71.500Q58.100 71.500 57 70.300Z" fill="#DE7F84" />
                    </g>
                    <g className={mouth("o")}><ellipse cx="60" cy="67.300" rx="2.100" ry="2.500" fill="#4C1519" /></g>
                    <g className={mouth("wavy")}><path d="M55.600 67.400Q57.100 65.300 58.600 67.200T61.600 67.200T64.400 66.700" {...line} strokeWidth="1.700" /></g>
                    <g className={mouth("pant")}>
                      <path d="M55.600 65.200Q60 64.200 64.400 65.200Q64 70.800 60 70.800Q56 70.800 55.600 65.200Z" fill="#4C1519" stroke={INK} strokeWidth="1.300" strokeLinejoin="round" />
                      <path d="M57.800 68.300H62.200V71.400A2.200 2.200 0 0 1 57.800 71.400Z" fill="#DE7F84" />
                    </g>
                  </g>
                </g>
              </svg>
              {FRONT.map(part)}
            </span>
          </span>
        </span>
      </span>
      {effect && <Effect kind={effect} />}
    </span>
  );
});

const EYES = [46.2, 73.8];

/** A glossy black bead eye. */
function Bead({ x, rx, ry }: { x: number; rx: number; ry: number }) {
  return (
    <>
      <ellipse cx={x} cy="60.5" rx={rx} ry={ry} fill="#26252A" />
      <ellipse cx={x} cy={60.5 + ry * 0.45} rx={rx * 0.62} ry={ry * 0.36} fill="#4A434C" opacity=".55" />
      <ellipse cx={x - rx * 0.3} cy={60.5 - ry * 0.42} rx={rx * 0.27} ry={ry * 0.24} fill="#FFFFFF" />
      <circle cx={x + rx * 0.34} cy={60.5 + ry * 0.34} r={rx * 0.13} fill="#FFFFFF" opacity=".6" />
    </>
  );
}

const STAR = "M0-8l2 6 6 2-6 2-2 6-2-6-6-2 6-2z";

/** Little drawings around Buddy. Each one is its own layer, so it can move cheaply. */
function Effect({ kind }: { kind: Fx }) {
  const star = (x: number, y: number, s = 1) => <path d={STAR} transform={`translate(${x} ${y}) scale(${s})`} fill="#FFC93F" stroke="#E09A0A" strokeWidth="1" strokeLinejoin="round" />;
  const layer = (i: number, children: React.ReactNode, cls: string) => (
    <svg key={`${kind}${i}`} className={`bl e ${cls} e${i}`} viewBox="0 0 124 110" aria-hidden="true">{children}</svg>
  );
  switch (kind) {
    case "sparkle":
      return layer(0, star(116, 22), "twinkle");
    case "stars":
      return <>{layer(0, star(116, 18), "twinkle")}{layer(1, star(7, 14, 0.8), "twinkle")}{layer(2, star(100, 3, 0.6), "twinkle")}</>;
    case "zzz":
      return <>{[0, 1, 2].map((i) => layer(i, <path d={["M94 26h8l-8 9h8", "M104 12h9l-9 10h9", "M112-3h10l-10 11h10"][i]} fill="none" stroke="#77707F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />, "zzz"))}</>;
    case "sweat":
      return <>{[0, 1].map((i) => layer(i, <path d={["M108 34q5 7 0 10q-5-3 0-10z", "M13 28q5 7 0 10q-5-3 0-10z"][i]} fill="#CBE8F8" stroke="#86B9D6" strokeWidth="1.2" strokeLinejoin="round" />, "sweat"))}</>;
    case "bang":
      return layer(0, (
        <g transform="translate(104 8) rotate(14)" strokeLinecap="round">
          <path d="M0-10V2" stroke="#D98E00" strokeWidth="7.5" />
          <circle cy="10.5" r="4.1" fill="#D98E00" />
          <path d="M0-10V2" stroke="#FFC233" strokeWidth="4.6" />
          <circle cy="10.5" r="2.4" fill="#FFC233" />
        </g>
      ), "bang");
    case "dots":
      return <>{[0, 1, 2].map((i) => layer(i, <circle cx={[101, 109, 118][i]} cy={[24, 13, 0][i]} r={[2.4, 3.6, 5.2][i]} fill="#FFFFFF" stroke="#B4AFBB" strokeWidth="1.4" />, "dots"))}</>;
    case "hearts":
      return <>{[0, 1, 2].map((i) => layer(i, <path d="M0 5C-9-2-5-9 0-4.5C5-9 9-2 0 5z" transform={`translate(${[104, 18, 88][i]} ${[24, 20, 8][i]}) scale(${[1.1, 0.95, 0.75][i]})`} fill="#F59AA0" stroke="#DB747C" strokeWidth="1" strokeLinejoin="round" />, "hearts"))}</>;
    case "swirl":
      return <>{[0, 1, 2].map((i) => <span key={i} className={`e orbit e${i}`}><svg viewBox="-10 -10 20 20" aria-hidden="true">{star(0, 0)}</svg></span>)}</>;
  }
}
