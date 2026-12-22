import { memo, useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { FIDGET_COUNT, Jelly, playBlink, playFidget, playReaction, playTails } from "../mascot/motion";
import { LOOKS, REACTION, type BuddyMood, type BuddyReaction, type Eyes, type Face, type Fx, type Mouth } from "../mascot/moods";
import "../mascot/buddy.css";

export type { BuddyMood, BuddyReaction } from "../mascot/moods";
/** What the user did to Buddy directly. */
export type BuddyPlay = "tap" | "flip" | "dizzy" | "pet" | "drag";

const INK = "#2B2B31";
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

/** Buddy, the grey mochi coach with a yellow headband (viewBox 0 0 124 110). */
export const Buddy = memo(function Buddy({ mood = "idle", size = 160, label, react, reactKey, calm: calmProp, onPlay }: BuddyProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const body = `url(#b${id})`;
  const band = `url(#h${id})`;
  const look = LOOKS[mood];
  const calm = calmProp || mood === "worried";

  const root = useRef<HTMLSpanElement>(null);
  const fx = useRef<HTMLSpanElement>(null);
  const pull = useRef<HTMLSpanElement>(null);
  const lids = useRef<SVGGElement>(null);
  const tails = useRef<SVGGElement>(null);
  const jelly = useRef<Jelly | null>(null);
  const [face, setFace] = useState<(Face & { fx?: Fx }) | null>(null);
  const faceTimer = useRef(0);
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
  const arm = ([x, y, rot, s = 1]: readonly [number, number, number, number?]): CSSProperties => ({ transform: `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${s})` });
  const line = { fill: "none", stroke: INK, strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

  return (
    <span
      ref={root}
      className={`buddy loop-${look.loop} ${awake ? "" : "still"}`}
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
      <svg className="bl b-ground" viewBox="0 0 124 110" aria-hidden="true">
        <ellipse cx="60" cy="104" rx="34" ry="5" fill="#E2E2DE" />
      </svg>
      <span className="b-loop">
        <span className="b-fx" ref={fx}>
          <span className="b-pull" ref={pull}>
            <span className="b-breathe">
              <svg className={`bl b-armL ${look.arms === "pump" ? "pump" : ""}`} viewBox="0 0 124 110" aria-hidden="true">
                <g className="pose" style={arm(look.armL)}><ellipse rx="7" ry="10" fill={body} stroke={INK} strokeWidth="3" /></g>
              </svg>
              <svg className={`bl b-armR ${look.arms ?? ""}`} viewBox="0 0 124 110" aria-hidden="true">
                <g className="pose" style={arm(look.armR)}><ellipse rx="7" ry="10" fill={body} stroke={INK} strokeWidth="3" /></g>
              </svg>
              <svg className="bl" viewBox="0 0 124 110" aria-hidden="true">
                <defs>
                  <radialGradient id={`b${id}`} cx="38%" cy="30%" r="78%">
                    <stop offset="0" stopColor="#FAFAFB" />
                    <stop offset=".55" stopColor="#D6D6DC" />
                    <stop offset="1" stopColor="#A4A4AE" />
                  </radialGradient>
                  <linearGradient id={`h${id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#FFC233" />
                    <stop offset="1" stopColor="#E89F00" />
                  </linearGradient>
                </defs>
                <path d="M60 14C92 14 108 40 108 66C108 90 88 100 60 100C32 100 12 90 12 66C12 40 28 14 60 14Z" fill={body} stroke={INK} strokeWidth="3" />
                <ellipse cx="60" cy="90" rx="27" ry="8" fill="#FAFAFB" opacity=".55" />
                <ellipse cx="42" cy="28" rx="10" ry="4.5" fill="#FFFFFF" opacity=".7" transform="rotate(-22 42 28)" />
                <path d="M15 47C40 37 80 37 105 47L106 57C80 47 40 47 14 57Z" fill={band} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M17 51.5C40 42.5 80 42.5 104 51.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
                <g className="b-tails" ref={tails}>
                  <path d="M16 50L3 42L5 53Z" fill={band} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M16 53L3 62L12 64Z" fill={band} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
                </g>
                <g className="b-cheeks">
                  <ellipse cx="35" cy="79" rx="7" ry="4" fill="#FFA3A3" opacity=".85" />
                  <ellipse cx="85" cy="79" rx="7" ry="4" fill="#FFA3A3" opacity=".85" />
                </g>
                <g className="b-face">
                  <g className={on(shown.brows === "fierce")}><path d="M39 58.5L51 61.5M81 58.5L69 61.5" {...line} strokeWidth="3" /></g>
                  <g className={on(shown.brows === "worry")}><path d="M39 62.5L50 58.5M81 62.5L70 58.5" {...line} strokeWidth="2.8" /></g>
                  <g className="b-gaze">
                    <g className="b-lids" ref={lids}>
                      <g className={eyes("open")}>
                        <circle cx="46" cy="69" r="5.5" fill={INK} />
                        <circle cx="74" cy="69" r="5.5" fill={INK} />
                        <circle cx="47.8" cy="67.2" r="1.9" fill="#FFFFFF" />
                        <circle cx="75.8" cy="67.2" r="1.9" fill="#FFFFFF" />
                      </g>
                      <g className={eyes("wide")}>
                        <circle cx="46" cy="68" r="7" fill={INK} />
                        <circle cx="74" cy="68" r="7" fill={INK} />
                        <circle cx="48.4" cy="65.6" r="2.6" fill="#FFFFFF" />
                        <circle cx="76.4" cy="65.6" r="2.6" fill="#FFFFFF" />
                        <circle cx="44" cy="70.6" r="1.2" fill="#FFFFFF" />
                        <circle cx="72" cy="70.6" r="1.2" fill="#FFFFFF" />
                      </g>
                    </g>
                  </g>
                  <g className={eyes("happy")}><path d="M41 70Q46 64 51 70M69 70Q74 64 79 70" {...line} /></g>
                  <g className={eyes("closed")}><path d="M41 69Q46 73 51 69M69 69Q74 73 79 69" {...line} /></g>
                  <g className={eyes("squeeze")}><path d="M41.5 65L50 69L41.5 73M78.5 65L70 69L78.5 73" {...line} /></g>
                  <g className={eyes("dizzy")}>
                    <path d="M46 69a1.6 1.6 0 0 1 3 1a3.6 3.6 0 0 1-6.6-1.4a5.4 5.4 0 0 1 9.6-2.4M74 69a1.6 1.6 0 0 1 3 1a3.6 3.6 0 0 1-6.6-1.4a5.4 5.4 0 0 1 9.6-2.4" {...line} strokeWidth="2.2" />
                  </g>
                  <g className="b-mouth">
                    <g className={mouth("smile")}><path d="M54 79Q60 84 66 79" {...line} strokeWidth="2.8" /></g>
                    <g className={mouth("small")}><path d="M56 80Q60 82.5 64 80" {...line} strokeWidth="2.8" /></g>
                    <g className={mouth("grin")}>
                      <path d="M53 78Q60 88 67 78Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
                      <ellipse cx="60" cy="83.5" rx="3.6" ry="2" fill="#FFA3A3" />
                    </g>
                    <g className={mouth("o")}><ellipse cx="60" cy="81" rx="3.4" ry="3.8" fill={INK} /></g>
                    <g className={mouth("wavy")}><path d="M53 81.5Q55.5 78.5 58 81.5T63 81.5T67 80.5" {...line} strokeWidth="2.6" /></g>
                    <g className={mouth("cat")}><path d="M52.5 78.5Q56 84 60 79.5Q64 84 67.5 78.5" {...line} strokeWidth="2.8" /></g>
                    <g className={mouth("pant")}>
                      <path d="M53.5 78Q60 76 66.5 78Q66 86 60 86Q54 86 53.5 78Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
                      <path d="M56.5 82.5H63.5V87A3.5 3.5 0 0 1 56.5 87Z" fill="#FFA3A3" stroke={INK} strokeWidth="1.6" />
                    </g>
                  </g>
                </g>
              </svg>
              <svg className={`bl b-front chin ${look.front === "chin" && !face ? "on" : ""}`} viewBox="0 0 124 110" aria-hidden="true">
                <ellipse cx="72" cy="91" rx="8" ry="6.5" fill={body} stroke={INK} strokeWidth="3" transform="rotate(-25 72 91)" />
              </svg>
              <svg className={`bl b-front worry ${look.front === "worry" ? "on" : ""}`} viewBox="0 0 124 110" aria-hidden="true">
                <ellipse cx="50" cy="92" rx="7" ry="5.5" fill={body} stroke={INK} strokeWidth="2.8" transform="rotate(20 50 92)" />
                <ellipse cx="70" cy="92" rx="7" ry="5.5" fill={body} stroke={INK} strokeWidth="2.8" transform="rotate(-20 70 92)" />
              </svg>
              <svg className={`bl b-front bottle ${look.front === "bottle" ? "on" : ""}`} viewBox="0 0 124 110" aria-hidden="true">
                <rect x="95" y="52" width="16" height="34" rx="6" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
                <rect x="95" y="64" width="16" height="12" fill="#FFC233" stroke={INK} strokeWidth="2.5" />
                <rect x="99" y="46" width="8" height="7" rx="2" fill={INK} />
                <ellipse cx="96" cy="80" rx="8" ry="7" fill={body} stroke={INK} strokeWidth="3" />
              </svg>
            </span>
          </span>
        </span>
      </span>
      {effect && <Effect kind={effect} />}
    </span>
  );
});

const STAR = "M0-8l2 6 6 2-6 2-2 6-2-6-6-2 6-2z";

/** Little drawings around Buddy. Each one is its own layer, so it can move cheaply. */
function Effect({ kind }: { kind: Fx }) {
  const star = (x: number, y: number, s = 1) => <path d={STAR} transform={`translate(${x} ${y}) scale(${s})`} fill="#FFC233" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />;
  const layer = (i: number, children: React.ReactNode, cls: string) => (
    <svg key={`${kind}${i}`} className={`bl e ${cls} e${i}`} viewBox="0 0 124 110" aria-hidden="true">{children}</svg>
  );
  switch (kind) {
    case "sparkle":
      return layer(0, star(116, 22), "twinkle");
    case "stars":
      return <>{layer(0, star(116, 18), "twinkle")}{layer(1, star(7, 14, 0.8), "twinkle")}{layer(2, star(100, 3, 0.6), "twinkle")}</>;
    case "zzz":
      return <>{[0, 1, 2].map((i) => layer(i, <path d={["M94 26h8l-8 9h8", "M104 12h9l-9 10h9", "M112-3h10l-10 11h10"][i]} fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />, "zzz"))}</>;
    case "sweat":
      return <>{[0, 1].map((i) => layer(i, <path d={["M108 34q5 7 0 10q-5-3 0-10z", "M13 28q5 7 0 10q-5-3 0-10z"][i]} fill="#FFFFFF" stroke={INK} strokeWidth="2" strokeLinejoin="round" />, "sweat"))}</>;
    case "bang":
      return layer(0, (
        <g transform="translate(104 8) rotate(14)" strokeLinecap="round">
          <path d="M0-10V2" stroke={INK} strokeWidth="9" />
          <circle cy="10.5" r="4.6" fill={INK} />
          <path d="M0-10V2" stroke="#FFC233" strokeWidth="4.6" />
          <circle cy="10.5" r="2.4" fill="#FFC233" />
        </g>
      ), "bang");
    case "dots":
      return <>{[0, 1, 2].map((i) => layer(i, <circle cx={[101, 109, 118][i]} cy={[24, 13, 0][i]} r={[2.4, 3.6, 5.2][i]} fill="#FFFFFF" stroke={INK} strokeWidth="2" />, "dots"))}</>;
    case "hearts":
      return <>{[0, 1, 2].map((i) => layer(i, <path d="M0 5C-9-2-5-9 0-4.5C5-9 9-2 0 5z" transform={`translate(${[104, 18, 88][i]} ${[24, 20, 8][i]}) scale(${[1.1, 0.95, 0.75][i]})`} fill="#FFA3A3" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />, "hearts"))}</>;
    case "swirl":
      return <>{[0, 1, 2].map((i) => <span key={i} className={`e orbit e${i}`}><svg viewBox="-10 -10 20 20" aria-hidden="true">{star(0, 0)}</svg></span>)}</>;
  }
}
