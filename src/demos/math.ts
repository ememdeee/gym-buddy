/** Tiny 3D math for the movement demos. Matrices are 3 columns: [x, y, z]. */
export type V3 = [number, number, number];
export type M3 = [V3, V3, V3];
export type Quat = [number, number, number, number];

export const RAD = Math.PI / 180;
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smooth = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
/** Part of `a` that is perpendicular to unit vector `n`, normalized. */
export const perp = (a: V3, n: V3): V3 => norm(sub(a, mul(n, dot(a, n))));
export const mirror = (a: V3): V3 => [-a[0], a[1], a[2]];

export const ID: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const apply = (m: M3, v: V3): V3 => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];
export const mm = (a: M3, b: M3): M3 => [apply(a, b[0]), apply(a, b[1]), apply(a, b[2])];
export const tr = (m: M3): M3 => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];

export function axisAngle(axis: V3, deg: number): M3 {
  const [x, y, z] = norm(axis);
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), k = 1 - c;
  return [
    [c + x * x * k, y * x * k + z * s, z * x * k - y * s],
    [x * y * k - z * s, c + y * y * k, z * y * k + x * s],
    [x * z * k + y * s, y * z * k - x * s, c + z * z * k],
  ];
}
export const rotX = (d: number) => axisAngle([1, 0, 0], d);
export const rotY = (d: number) => axisAngle([0, 1, 0], d);
export const rotZ = (d: number) => axisAngle([0, 0, 1], d);

/** Smallest rotation that turns unit vector a into unit vector b. */
export function between(a: V3, b: V3): M3 {
  const c = dot(a, b);
  const ax = cross(a, b);
  if (len(ax) < 1e-6) return c > 0 ? ID : axisAngle(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), 180);
  return axisAngle(ax, Math.atan2(len(ax), c) / RAD);
}

export function toQuat(m: M3): Quat {
  const [a, b, c] = m;
  const t = a[0] + b[1] + c[2];
  let q: Quat;
  if (t > 0) q = [b[2] - c[1], c[0] - a[2], a[1] - b[0], 1 + t];
  else if (a[0] > b[1] && a[0] > c[2]) q = [1 + a[0] - b[1] - c[2], a[1] + b[0], c[0] + a[2], b[2] - c[1]];
  else if (b[1] > c[2]) q = [a[1] + b[0], 1 + b[1] - a[0] - c[2], b[2] + c[1], c[0] - a[2]];
  else q = [c[0] + a[2], b[2] + c[1], 1 + c[2] - a[0] - b[1], a[1] - b[0]];
  const l = Math.hypot(...q);
  return q.map((v) => v / l) as Quat;
}
export function fromQuat([x, y, z, w]: Quat): M3 {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ];
}
/** Rotation part-way between two rotations. */
export function slerp(a: M3, b: M3, t: number): M3 {
  const p = toQuat(a);
  const q = toQuat(b);
  let d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3];
  const s = d < 0 ? -1 : 1;
  d *= s;
  const th = Math.acos(clamp(d, -1, 1));
  const k = Math.sin(th);
  const wa = k < 1e-4 ? 1 - t : Math.sin((1 - t) * th) / k;
  const wb = (k < 1e-4 ? t : Math.sin(t * th) / k) * s;
  const r = p.map((v, i) => v * wa + q[i] * wb) as Quat;
  const l = Math.hypot(...r);
  return fromQuat(r.map((v) => v / l) as Quat);
}
export const angleDeg = (a: V3, b: V3) => Math.acos(clamp(dot(norm(a), norm(b)), -1, 1)) / RAD;
