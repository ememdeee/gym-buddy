import { add, mul, rotX, type V3 } from "./math";
import { box, disc, rod, type Part } from "./scene";
import type { Leg } from "./skeleton";
import { RAD } from "./math";

/** Same parts on the left and the right side. */
export const both = (f: (s: -1 | 1) => Part[]): Part[] => [...f(-1), ...f(1)];
export const flipX = (v: V3): V3 => [-v[0], v[1], v[2]];

export const stand = (x = 0.12, yaw = 10, z = 0): Leg => ({ ankle: [x, 0.085, z], knee: [Math.sin(yaw * RAD), 0, 1], yaw });
/** Feet flat on the floor while sitting on a bench. */
export const sit = (x = 0.2, z = 0.42, yaw = 15): Leg => ({ ankle: [x, 0.085, z], knee: [x * 1.2, 1, 0.5], yaw });

export function flatBench(z = -0.36, length = 1.1): Part[] {
  const a = z - length / 2 + 0.15, b = z + length / 2 - 0.15;
  return [
    box([0, 0.405, z], [0.28, 0.07, length], "pad"),
    box([0, 0.35, z], [0.07, 0.05, length - 0.1], "frame"),
    ...[a, b].flatMap((q) => [box([0, 0.18, q], [0.06, 0.32, 0.06], "frame"), box([0, 0.025, q], [0.4, 0.05, 0.07], "frame")]),
  ];
}

/** Seat plus a back rest behind a body that leans back by -pitch degrees. */
export function seatBack(hips: V3, pitch: number, length = 0.72, width = 0.28): Part[] {
  const r = rotX(pitch);
  const p = (y: number, z: number): V3 => add(hips, add(mul(r[1], y), mul(r[2], z)));
  const top = p(length - 0.2, -0.17);
  return [
    box(p(length / 2 - 0.02, -0.145), [width, length, 0.065], "pad", r),
    box([0, hips[1] - 0.155, hips[2] + 0.06], [0.32, 0.065, 0.36], "pad"),
    box([0, (hips[1] - 0.19) / 2, hips[2] + 0.02], [0.07, hips[1] - 0.19, 0.07], "frame"),
    rod(p(0.2, -0.19), [0, 0.05, top[2] - 0.05], 0.025, "frame"),
    box([0, 0.025, hips[2] + 0.02], [0.42, 0.05, 0.07], "frame"),
    box([0, 0.025, hips[2] - 0.2], [0.07, 0.05, 0.5 + Math.abs(top[2] - hips[2])], "frame"),
    box([0, 0.025, top[2] - 0.05], [0.42, 0.05, 0.07], "frame"),
  ];
}

/** Cable tower standing at z (weights away from the user on side `face`), pulley at height y. */
export function tower(x: number, z: number, y: number, face: 1 | -1, lift: number, height = 2.15): { parts: Part[]; from: V3 } {
  const back = z + face * 0.16;
  const from: V3 = [x, y, z - face * 0.07];
  return {
    from,
    parts: [
      ...both((s) => [box([x + s * 0.19, height / 2, back], [0.05, height, 0.06], "frame")]),
      box([x, height - 0.03, back], [0.43, 0.06, 0.08], "frame"),
      box([x, 0.03, back - face * 0.1], [0.5, 0.06, 0.36], "frame"),
      box([x, height / 2, z + face * 0.02], [0.045, height, 0.045], "frame"),
      box([x, y, z - face * 0.02], [0.07, 0.12, 0.07], "dark"),
      disc([x, y, z - face * 0.065], [1, 0, 0], 0.045, 0.025, "dark"),
      box([x, 0.3, back], [0.26, 0.46, 0.09], "stack"),
      box([x, 0.67 + lift, back], [0.26, 0.26, 0.09], "stack"),
      rod([x, 0.8 + lift, back], [x, height - 0.06, back], 0.005, "cable"),
    ],
  };
}

export const cable = (a: V3, b: V3): Part => rod(a, b, 0.005, "cable");
export const handle = (grip: V3, axis: V3, half = 0.065): Part => rod(add(grip, mul(axis, -half)), add(grip, mul(axis, half)), 0.0145, "dark");

/** Rope with two ends, one in each hand. `knot` is where the ends meet. */
export function rope(knot: V3, grip: V3, axis: V3): Part[] {
  return both((s) => {
    const g: V3 = [s * grip[0], grip[1], grip[2]];
    const a: V3 = [s * axis[0], axis[1], axis[2]];
    return [rod(knot, add(g, mul(a, 0.045)), 0.012, "dark"), rod(add(g, mul(a, 0.05)), add(g, mul(a, -0.055)), 0.0135, "dark"), disc(add(g, mul(a, -0.065)), a, 0.022, 0.03, "rubber")];
  });
}
