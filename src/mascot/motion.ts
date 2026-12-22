import type { BuddyReaction } from "./moods";

/** Body pose for one keyframe. y is in units of 1/100 of Buddy's height, up is negative. */
interface P {
  at: number;
  y?: number;
  x?: number;
  rot?: number;
  spin?: number;
  sx?: number;
  sy?: number;
  ease?: string;
}

const OUT = "cubic-bezier(.2,.7,.3,1)";
const IN = "cubic-bezier(.6,0,.8,.4)";
const SOFT = "ease-in-out";

const MOVES: Record<Exclude<BuddyReaction, "drag">, { ms: number; frames: P[] }> = {
  pop: { ms: 440, frames: [{ at: 0.25, sx: 1.08, sy: 0.91 }, { at: 0.6, sx: 0.97, sy: 1.04 }, { at: 0.82, sx: 1.01, sy: 0.99 }] },
  nod: { ms: 560, frames: [{ at: 0.3, sx: 1.05, sy: 0.93 }, { at: 0.65, sx: 0.985, sy: 1.02 }] },
  up: { ms: 620, frames: [{ at: 0.16, sx: 1.12, sy: 0.86, ease: OUT }, { at: 0.45, y: -16, sx: 0.93, sy: 1.09, ease: IN }, { at: 0.68, sx: 1.1, sy: 0.89 }, { at: 0.85, sx: 0.98, sy: 1.03 }] },
  down: { ms: 620, frames: [{ at: 0.3, sx: 1.16, sy: 0.82 }, { at: 0.6, sx: 0.96, sy: 1.04 }, { at: 0.82, sx: 1.02, sy: 0.98 }] },
  boing: {
    ms: 860,
    frames: [
      { at: 0.15, sx: 1.2, sy: 0.76, ease: OUT },
      { at: 0.42, y: -28, sx: 0.9, sy: 1.13, ease: IN },
      { at: 0.62, sx: 1.17, sy: 0.8 },
      { at: 0.78, y: -3, sx: 0.95, sy: 1.06 },
      { at: 0.9, sx: 1.03, sy: 0.97 },
    ],
  },
  giggle: {
    ms: 880,
    frames: [
      { at: 0.1, sx: 1.12, sy: 0.88 },
      { at: 0.24, rot: -6, sx: 0.97, sy: 1.03 },
      { at: 0.38, rot: 6, sx: 1.06, sy: 0.94 },
      { at: 0.52, rot: -4.5, sx: 0.98, sy: 1.03 },
      { at: 0.66, rot: 3.5, sx: 1.04, sy: 0.96 },
      { at: 0.82, rot: -1.5, sx: 0.99, sy: 1.01 },
    ],
  },
  lean: {
    ms: 820,
    frames: [
      { at: 0.18, x: 5, rot: 13, sx: 0.95, sy: 1.02, ease: OUT },
      { at: 0.42, x: -2, rot: -8, sx: 1.04, sy: 0.96 },
      { at: 0.62, rot: 4.5, sx: 0.98, sy: 1.02 },
      { at: 0.82, rot: -1.8 },
    ],
  },
  flip: {
    ms: 1150,
    frames: [
      { at: 0.17, sx: 1.22, sy: 0.72, ease: OUT },
      { at: 0.32, y: -34, spin: 70, sx: 0.92, sy: 1.1, ease: "linear" },
      { at: 0.46, y: -44, spin: 190, sx: 1, sy: 1, ease: "linear" },
      { at: 0.62, y: -20, spin: 325, sx: 0.95, sy: 1.06, ease: IN },
      { at: 0.7, spin: 360, sx: 1.2, sy: 0.77 },
      { at: 0.82, y: -4, spin: 360, sx: 0.94, sy: 1.07 },
      { at: 0.92, spin: 360, sx: 1.03, sy: 0.97 },
      { at: 1, spin: 360 },
    ],
  },
  dizzy: {
    ms: 2500,
    frames: [
      { at: 0.1, rot: 13, x: 3, sx: 1.03, sy: 0.96 },
      { at: 0.24, rot: -12, x: -3, sx: 0.98, sy: 1.02 },
      { at: 0.38, rot: 11, x: 3, sx: 1.03, sy: 0.96 },
      { at: 0.52, rot: -9, x: -2, sx: 0.98, sy: 1.02 },
      { at: 0.66, rot: 7, x: 1.5, sx: 1.03, sy: 0.97 },
      { at: 0.8, rot: -4, x: -1 },
      { at: 0.91, rot: 2 },
    ],
  },
  pet: { ms: 700, frames: [{ at: 0.35, sx: 0.95, sy: 1.06 }, { at: 0.7, sx: 1.03, sy: 0.97 }] },
};

/** Small idle movements, played now and then so Buddy never looks frozen. */
const FIDGETS: { ms: number; frames: P[] }[] = [
  { ms: 1500, frames: [{ at: 0.25, rot: -5, ease: SOFT }, { at: 0.45, rot: -5, ease: SOFT }, { at: 0.75, rot: 4, ease: SOFT }] },
  { ms: 900, frames: [{ at: 0.2, sx: 1.07, sy: 0.92, ease: OUT }, { at: 0.45, y: -8, sx: 0.96, sy: 1.05, ease: IN }, { at: 0.68, sx: 1.05, sy: 0.95 }, { at: 0.85, sx: 0.99, sy: 1.01 }] },
  { ms: 1700, frames: [{ at: 0.35, sx: 0.93, sy: 1.1, ease: SOFT }, { at: 0.55, sx: 0.93, sy: 1.1, ease: SOFT }, { at: 0.75, sx: 1.06, sy: 0.94 }] },
  { ms: 1000, frames: [{ at: 0.2, x: -2, rot: -3 }, { at: 0.4, x: 2, rot: 3 }, { at: 0.6, x: -1.5, rot: -2.5 }, { at: 0.8, x: 1, rot: 1.5 }] },
];

/** Same list of functions in every frame, so browsers blend them one by one (a flip really turns). */
function css(p: Omit<P, "at">, dir: number): string {
  const { x = 0, y = 0, rot = 0, spin = 0, sx = 1, sy = 1 } = p;
  return `translate(${x * dir}%, ${y}%) translateY(-42%) rotate(${spin * dir}deg) translateY(42%) rotate(${rot * dir}deg) scale(${sx}, ${sy})`;
}

function run(el: HTMLElement, move: { ms: number; frames: P[] }, dir: number): Animation | null {
  if (typeof el.animate !== "function") return null;
  // Start from where Buddy is now, so quick taps never make it jump.
  const from = getComputedStyle(el).transform;
  for (const a of el.getAnimations()) a.cancel();
  const frames: Keyframe[] = [{ offset: 0, transform: from && from !== "none" ? from : css({}, dir), easing: OUT }];
  for (const f of move.frames) frames.push({ offset: f.at, transform: css(f, dir), easing: f.ease ?? SOFT });
  if (move.frames[move.frames.length - 1].at < 1) frames.push({ offset: 1, transform: css({}, dir) });
  return el.animate(frames, { duration: move.ms });
}

export function playReaction(el: HTMLElement, kind: BuddyReaction, dir = 1): void {
  if (kind === "drag") return;
  run(el, MOVES[kind], dir);
}

export function playFidget(el: HTMLElement, i: number, dir: number): void {
  run(el, FIDGETS[i % FIDGETS.length], dir);
}

export const FIDGET_COUNT = FIDGETS.length;

/** The headband knot flutters after a move: follow-through. */
export function playTails(el: SVGElement): void {
  if (typeof el.animate !== "function") return;
  for (const a of el.getAnimations()) a.cancel();
  el.animate(
    [{ transform: "rotate(0deg)" }, { transform: "rotate(16deg)", offset: 0.2 }, { transform: "rotate(-13deg)", offset: 0.42 }, { transform: "rotate(8deg)", offset: 0.62 }, { transform: "rotate(-4deg)", offset: 0.82 }, { transform: "rotate(0deg)" }],
    { duration: 1000, easing: SOFT },
  );
}

export function playBlink(el: SVGElement): void {
  if (typeof el.animate !== "function") return;
  const open = { transform: "scaleY(1)" };
  const shut = { transform: "scaleY(0.08)" };
  const twice = Math.random() < 0.2;
  el.animate(twice ? [open, shut, open, shut, open] : [open, shut, open], { duration: twice ? 360 : 170, easing: SOFT });
}

/**
 * Jelly spring for pressing and dragging. Runs only while something moves and
 * writes straight to the element, so React does not re-render.
 */
export class Jelly {
  private x = 0; private y = 0; private q = 0;
  private vx = 0; private vy = 0; private vq = 0;
  private tx = 0; private ty = 0; private tq = 0;
  private raf = 0;
  private last = 0;
  constructor(private el: HTMLElement) {}

  /** x and y: pull from -1 to 1. squish: 0 to 1. */
  to(x: number, y: number, squish: number): void {
    this.tx = x; this.ty = y; this.tq = squish;
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.step);
    }
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private step = (t: number) => {
    let dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 120);
      dt -= h;
      this.vx += ((this.tx - this.x) * 420 - this.vx * 15) * h;
      this.vy += ((this.ty - this.y) * 420 - this.vy * 15) * h;
      this.vq += ((this.tq - this.q) * 420 - this.vq * 17) * h;
      this.x += this.vx * h; this.y += this.vy * h; this.q += this.vq * h;
    }
    const moving = [this.x - this.tx, this.y - this.ty, this.q - this.tq, this.vx / 20, this.vy / 20, this.vq / 20].some((v) => Math.abs(v) > 0.002);
    const { x, y, q } = this;
    const resting = !moving && !this.tx && !this.ty && !this.tq;
    // Feet stay on the floor; the top follows the finger and stretches.
    const sy = 1 - y * 0.24 - q * 0.2 - Math.abs(x) * 0.05;
    const sx = 1 + y * 0.15 + q * 0.17 + Math.abs(x) * 0.09;
    this.el.style.transform = resting ? "" : `translateX(${x * 7}%) skewX(${-x * 17}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    this.raf = moving ? requestAnimationFrame(this.step) : 0;
  };
}
