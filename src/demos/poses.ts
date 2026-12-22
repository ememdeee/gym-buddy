import { ID, lerp, type V3 } from "./math";
import { boneAt, solve, type Pose } from "./skeleton";

/** Position between start and end at a moment in the loop, with soft turns. */
export function loopPosition(sec: number, [a, holdA, b, holdB]: readonly [number, number, number, number]): number {
  let s = sec % (a + holdA + b + holdB);
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  if (s < a) return ease(s / a);
  s -= a;
  if (s < holdA) return 1;
  s -= holdA;
  if (s < b) return 1 - ease(s / b);
  return 0;
}

/** Where a point fixed to the chest ends up (equipment that rests on the body). */
export function onChest(pose: Omit<Pose, "armL">, p: V3): V3 {
  const s = solve({ ...pose, armL: { grip: [0.3, 1, 0.3], axis: [0, 0, 1], elbow: [0, 0, -1] } });
  return boneAt(s.chest, p);
}

/** Smooth path through three points: start, a point on the way, end. */
export const via = (a: V3, m: V3, b: V3, t: number): V3 =>
  [0, 1, 2].map((i) => {
    const c = 2 * m[i] - (a[i] + b[i]) / 2;
    return lerp(lerp(a[i], c, t), lerp(c, b[i], t), t);
  }) as V3;
export { ID };
