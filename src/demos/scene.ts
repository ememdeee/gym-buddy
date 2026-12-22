import { add, cross, mul, norm, sub, type M3, type V3 } from "./math";

/** Building blocks for gym equipment. */
export type Tone = "steel" | "dark" | "pad" | "frame" | "rubber" | "cable" | "band" | "stack";
export interface Part {
  shape: "box" | "cyl" | "ball";
  /** Columns: scaled axes of the unit shape; o = center. */
  m: M3;
  o: V3;
  tone: Tone;
}

/** Box by center and full size. `r` rotates it. */
export function box(o: V3, size: V3, tone: Tone, r?: M3): Part {
  const a = r ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return { shape: "box", o, tone, m: [mul(a[0], size[0] / 2), mul(a[1], size[1] / 2), mul(a[2], size[2] / 2)] };
}
/** Round bar between two points. */
export function rod(a: V3, b: V3, radius: number, tone: Tone): Part {
  const half = mul(sub(b, a), 0.5);
  const y = norm(half);
  const x = norm(cross(y, Math.abs(y[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return { shape: "cyl", o: add(a, half), tone, m: [mul(x, radius), half, mul(cross(x, y), radius)] };
}
export const disc = (center: V3, axis: V3, radius: number, width: number, tone: Tone): Part => {
  const h = mul(norm(axis), width / 2);
  return rod(sub(center, h), add(center, h), radius, tone);
};
export const ball = (o: V3, r: number, tone: Tone): Part => ({ shape: "ball", o, tone, m: [[r, 0, 0], [0, r, 0], [0, 0, r]] });

/** Olympic barbell with plates; `center` is between the hands. */
export function barbell(center: V3, axis: V3 = [1, 0, 0], plate = 0.2, half = 0.98): Part[] {
  const u = norm(axis);
  const p = (d: number) => add(center, mul(u, d));
  const parts = [rod(p(-half), p(half), 0.0145, "steel")];
  for (const s of [-1, 1]) {
    parts.push(
      rod(p(s * 0.66), p(s * (half + 0.02)), 0.025, "steel"),
      disc(p(s * 0.665), u, 0.038, 0.022, "steel"),
      disc(p(s * 0.7), u, plate, 0.045, "rubber"),
      disc(p(s * 0.742), u, plate * 0.72, 0.034, "dark"),
      disc(p(s * 0.768), u, 0.034, 0.018, "steel"),
    );
  }
  return parts;
}
/** Dumbbell; the handle runs along `axis`. */
export function dumbbell(center: V3, axis: V3, r = 0.058): Part[] {
  const u = norm(axis);
  const p = (d: number) => add(center, mul(u, d));
  const parts = [rod(p(-0.08), p(0.08), 0.0145, "steel")];
  for (const s of [-1, 1]) parts.push(disc(p(s * 0.088), u, r, 0.052, "rubber"), disc(p(s * 0.122), u, r * 0.8, 0.018, "dark"));
  return parts;
}
