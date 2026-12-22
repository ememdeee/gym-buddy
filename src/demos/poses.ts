import { RAD, add, apply, clamp, cross, lerp, mul, norm, perp, rotX, sub, type V3 } from "./math";
import { FOREARM, J, SHIN, THIGH, UPPER_ARM, boneAt, solve, type Arm, type Leg, type Pose } from "./skeleton";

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

export type Base = Omit<Pose, "armL">;
const DUMMY: Arm = { grip: [0.3, 1, 0.3], axis: [0, 0, 1], elbow: [0, 0, -1] };

/** Direction in the side plane: 0 = down, 90 = forward, 180 = up. `out` tips it sideways. */
export const dir = (deg: number, out = 0): V3 => [Math.sin(out * RAD), -Math.cos(deg * RAD) * Math.cos(out * RAD), Math.sin(deg * RAD) * Math.cos(out * RAD)];
/** Direction in the horizontal plane: 0 = forward, 90 = out to the side. `up` tips it. */
export const flat = (az: number, up = 0): V3 => [Math.sin(az * RAD) * Math.cos(up * RAD), Math.sin(up * RAD), Math.cos(az * RAD) * Math.cos(up * RAD)];
/** Thumb direction of a hammer grip for a forearm at `deg` (see dir). */
export const hammer = (deg: number): V3 => dir(deg + 90);

/** Arm from the directions of the upper arm and forearm instead of a hand position. */
export function armTo(base: Base, upper: V3, fore: V3, axis: V3, extra: Partial<Arm> = {}): Arm {
  const u = norm(upper), f = norm(fore), a = norm(axis);
  const d = perp(f, a);
  const x = cross(mul(d, -1), a);
  // Same offset as the closed hand in the skeleton.
  const hand = add(add(mul(x, J.grip[0] - J.wrist[0]), mul(d, J.wrist[1] - J.grip[1])), mul(a, J.grip[2] - J.wrist[2]));
  let arm: Arm = { ...DUMMY, ...extra, axis: a, elbow: sub(u, f) };
  for (let i = 0; i < 5; i++) {
    const s = solve({ ...base, armL: arm }).left.shoulder;
    arm = { ...arm, grip: add(add(add(s, mul(u, UPPER_ARM)), mul(f, FOREARM)), hand) };
  }
  return arm;
}

/** Hands hanging on nearly straight arms: x and z are fixed, the height follows. */
export function hang(base: Base, x: number, z: number, axis: V3, extra: Partial<Arm> = {}): Arm {
  let arm: Arm = { ...DUMMY, elbow: [0.3, 0, -1], ...extra, axis };
  let reach = 0.63;
  for (let i = 0; i < 9; i++) {
    const s = solve({ ...base, armL: arm }).left;
    if (i > 2) reach += clamp((s.elbowBend - 12) * 0.0006, -0.02, 0.02) - s.armMiss * 0.5;
    const d = [x - s.shoulder[0], z - s.shoulder[2]];
    arm = { ...arm, grip: [x, s.shoulder[1] - Math.sqrt(Math.max(0.01, reach ** 2 - d[0] ** 2 - d[1] ** 2)), z] };
  }
  return arm;
}

/** Leg from the angles of thigh and shin (see dir); the foot keeps its angle to the shin. */
export function legTo(base: { hips: V3; pitch?: number }, thigh: number, shin: number, out = 0, foot = 0): Leg {
  const hip = add(base.hips, apply(rotX(base.pitch ?? 0), sub(J.hip, J.hips)));
  const t = dir(thigh, out), s = dir(shin, out * 0.3);
  return { ankle: add(add(hip, mul(t, THIGH)), mul(s, SHIN)), knee: sub(t, s), pitch: -shin + foot };
}

/** Turns in the side plane around a pivot, from a to b. */
export function arc(a: V3, b: V3, pivot: V3, t: number): V3 {
  const at = (p: V3) => Math.atan2(p[1] - pivot[1], p[2] - pivot[2]);
  const r = lerp(Math.hypot(a[1] - pivot[1], a[2] - pivot[2]), Math.hypot(b[1] - pivot[1], b[2] - pivot[2]), t);
  let d = at(b) - at(a);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  const g = at(a) + d * t;
  return [lerp(a[0], b[0], t), pivot[1] + r * Math.sin(g), pivot[2] + r * Math.cos(g)];
}
/** A pivot at the same distance from both ends, `d` to the side of the path (sign picks the side). */
export function pivotOf(a: V3, b: V3, d: number, x: number): V3 {
  const y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(y, z);
  return [x, (a[1] + b[1]) / 2 + (z / l) * d, (a[2] + b[2]) / 2 - (y / l) * d];
}
/** A point on the body in the canonical standing pose, seen in the leaned torso (no spine bend). */
export const onHips = (base: { hips: V3; pitch?: number }, p: V3): V3 => add(base.hips, apply(rotX(base.pitch ?? 0), sub(p, J.hips)));
