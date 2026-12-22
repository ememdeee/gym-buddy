import { add, apply, clamp, dot, len, mirror, mm, mul, norm, rotX, rotY, rotZ, smooth, sub, tr, type M3, type V3 } from "../../src/demos/math";
import { bindPose, CENTER, SIDE, type Bone, type CenterBone, type SideBone } from "../../src/demos/skeleton";
import { MUSCLES } from "../../src/demos/muscleIds";
import { ARM, HAND, LEG, SHOE, TORSO, type Prim } from "./anatomy";

const bind = bindPose();
const boneIdx = (b: CenterBone | SideBone) => {
  const c = CENTER.indexOf(b as CenterBone);
  return c >= 0 ? c : CENTER.length + SIDE.indexOf(b as SideBone);
};
const local = (b: Bone, p: V3): V3 => add(apply(tr(b.r), sub(p, b.o)), b.j);

type Fn = (p: V3) => number;
interface Shape { fn: Fn; k: number; m: number }

function shape(pr: Prim): Shape {
  const b = bind.bones[boneIdx(pr.bone)];
  let fn: Fn;
  if (pr.el) {
    const [c, r, t] = pr.el;
    const inv: M3 | null = t ? tr(mm(rotZ(t[2]), mm(rotY(t[1]), rotX(t[0])))) : null;
    fn = (p) => {
      let q = sub(local(b, p), c);
      if (inv) q = apply(inv, q);
      const k0 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]);
      const k1 = Math.hypot(q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2);
      return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
    };
  } else {
    const [a, e, ra, rb] = pr.rc!;
    const ab = sub(e, a);
    const l2 = dot(ab, ab);
    fn = (p) => {
      const q = sub(local(b, p), a);
      const h = clamp(dot(q, ab) / l2);
      return len(sub(q, mul(ab, h))) - (ra + (rb - ra) * h);
    };
  }
  return { fn, k: pr.k ?? 0.01, m: pr.m ? MUSCLES.indexOf(pr.m) : -1 };
}

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const fold = (list: Shape[]) => (p: V3) => {
  let d = 10;
  for (const s of list) d = smin(d, s.fn(p), s.k);
  return d;
};

const torsoShapes = TORSO.map(shape), armShapes = ARM.map(shape), legShapes = LEG.map(shape);
const torsoHalf = fold(torsoShapes);
const torso: Fn = (p) => smin(torsoHalf(p), torsoHalf(mirror(p)), 0.012);
const armF = fold(armShapes);
const legF = fold(legShapes);
const body: Fn = (p) => {
  const leg = smin(legF(p), legF(mirror(p)), 0.006);
  return smin(smin(torso(p), leg, 0.035), armF(p), 0.03);
};
const handF = fold(HAND.map(shape));
const shoeRaw = fold(SHOE.map(shape));
const footBone = bind.bones[boneIdx("foot")];
const shoeF: Fn = (p) => Math.max(shoeRaw(p), 0.002 - local(footBone, p)[1], local(footBone, p)[1] - 0.128);

/** The two nearest muscles and how clearly the point belongs to each (0.5 = the edge). */
type MuscleMix = [number, number, number, number];
interface Vtx { p: V3; n: V3; w: [number, number][]; m: MuscleMix; mat: number }
interface Mesh { v: Vtx[]; idx: number[]; half: boolean }

const grad = (f: Fn, p: V3): V3 => {
  const e = 0.0012;
  return norm([
    f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]),
    f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]),
    f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e]),
  ]);
};

/** Surface nets. With `half`, the grid straddles x = 0 and the seam is snapped onto it. */
function mesh(f: Fn, lo: V3, hi: V3, h: number, half: boolean, attrs: (p: V3) => Omit<Vtx, "p" | "n">): Mesh {
  if (half) lo = [-h / 2, lo[1], lo[2]];
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const val = new Float32Array(n[0] * n[1] * n[2]);
  const id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const pos = (i: number, j: number, k: number): V3 => [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h];
  // Blocks that are clearly far from the surface get one sample only.
  const S = 5;
  for (let k = 0; k < n[2]; k += S) for (let j = 0; j < n[1]; j += S) for (let i = 0; i < n[0]; i += S) {
    const far = f(pos(i + (S - 1) / 2, j + (S - 1) / 2, k + (S - 1) / 2));
    const skip = Math.abs(far) > h * S * 1.8;
    for (let c = k; c < Math.min(k + S, n[2]); c++) for (let b = j; b < Math.min(j + S, n[1]); b++) for (let a = i; a < Math.min(i + S, n[0]); a++) val[id(a, b, c)] = skip ? far : f(pos(a, b, c));
  }
  const cell = new Int32Array(val.length).fill(-1);
  const v: Vtx[] = [];
  const C = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const vals = C.map((c) => val[id(i + c[0], j + c[1], k + c[2])]);
    const neg = vals.filter((x) => x < 0).length;
    if (neg === 0 || neg === 8) continue;
    let s: V3 = [0, 0, 0], cnt = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      const b = a | bit;
      if (b === a || vals[a] < 0 === vals[b] < 0) continue;
      const t = vals[a] / (vals[a] - vals[b]);
      const pa = pos(i + C[a][0], j + C[a][1], k + C[a][2]), pb = pos(i + C[b][0], j + C[b][1], k + C[b][2]);
      s = add(s, add(pa, mul(sub(pb, pa), t)));
      cnt++;
    }
    let p = mul(s, 1 / cnt);
    const seam = half && i === 0;
    for (let it = 0; it < 3; it++) {
      const g = grad(f, p);
      const d = clamp(f(p), -h * 0.4, h * 0.4);
      p = sub(p, mul(g, d));
      if (seam) p[0] = 0;
    }
    const nn = grad(f, p);
    if (seam) nn[0] = 0;
    cell[id(i, j, k)] = v.length;
    v.push({ p, n: norm(nn), ...attrs(p) });
  }
  const idx: number[] = [];
  const st = [1, n[0], n[0] * n[1]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = [i, j, k], o = id(i, j, k);
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, w = (ax + 2) % 3;
      if (c[u] === 0 || c[w] === 0) continue;
      const a = val[o], b = val[o + st[ax]];
      if (a < 0 === b < 0) continue;
      const q = [cell[o - st[u] - st[w]], cell[o - st[w]], cell[o], cell[o - st[u]]];
      if (q.some((x) => x < 0)) continue;
      const f4 = a < 0 ? q : [q[3], q[2], q[1], q[0]];
      // Split along the shorter diagonal.
      const d1 = len(sub(v[f4[0]].p, v[f4[2]].p)), d2 = len(sub(v[f4[1]].p, v[f4[3]].p));
      if (d1 <= d2) idx.push(f4[0], f4[1], f4[2], f4[0], f4[2], f4[3]);
      else idx.push(f4[0], f4[1], f4[3], f4[1], f4[2], f4[3]);
    }
  }
  return { v, idx, half };
}

const W = (parts: [CenterBone | SideBone, number][]): [number, number][] => {
  const m = new Map<number, number>();
  for (const [b, w] of parts) if (w > 0.004) m.set(boneIdx(b), (m.get(boneIdx(b)) ?? 0) + w);
  const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const s = top.reduce((x, y) => x + y[1], 0);
  return top.map(([b, w]) => [b, w / s]);
};
const muscleOf = (p: V3, shapes: Shape[]): MuscleMix => {
  const best = new Map<number, number>();
  for (const s of shapes) {
    const d = s.fn(p) + (s.m < 0 ? 0.002 : 0);
    if (d < (best.get(s.m) ?? 9)) best.set(s.m, d);
  }
  const value = (m: number) => {
    const other = Math.min(...[...best].filter(([k]) => k !== m).map(([, d]) => d), 9);
    return clamp(0.5 + (other - best.get(m)!) / 0.028);
  };
  const [a, b] = [...best].filter(([m]) => m >= 0).sort((x, y) => x[1] - y[1]).map(([m]) => m);
  return [a ?? -1, b ?? -1, a === undefined ? 0 : value(a), b === undefined ? 0 : value(b)];
};

/** How far a point is inside the hair (m). Clear front, so you can always tell where the figure looks. */
const hairDepth = (p: V3) => {
  const side = 1.66 - 0.055 * smooth(0.0, -0.05, p[2]) + 0.05 * smooth(0.02, 0.055, p[2]);
  return p[1] - side;
};
const B = (n: SideBone) => bind.bones[boneIdx(n)];
/** Two-segment joint: how much of upper / half-way / lower bone. b < 0 = upper side. */
const hinge = (b: number, w: number): [number, number, number] => {
  const lo = 1 - smooth(-w, 0, b), up = smooth(0, w, b);
  return [lo, 1 - lo - up, up];
};

function bodyAttrs(p: V3): Omit<Vtx, "p" | "n"> {
  const dT = torso(p), dA = armF(p), dL = legF(p);
  const wa = smooth(-0.035, 0.035, dT - dA);
  const wl = (1 - wa) * smooth(-0.045, 0.045, dT - dL);
  const wt = 1 - wa - wl;
  const parts: [CenterBone | SideBone, number][] = [];
  const y = p[1];
  const s1 = smooth(0.99, 1.1, y), s2 = smooth(1.14, 1.27, y), s3 = smooth(1.42, 1.5, y), s4 = smooth(1.545, 1.59, y);
  const cl = smooth(0.05, 0.15, p[0]) * smooth(1.26, 1.4, y) * (1 - s4) * 0.85;
  parts.push(["hips", wt * (1 - s1)], ["spine", wt * s1 * (1 - s2)], ["chest", wt * s2 * (1 - s3) * (1 - cl)], ["neck", wt * s3 * (1 - s4) * (1 - cl)], ["head", wt * s4], ["clav", wt * s2 * (1 - s4) * cl]);
  if (wa > 0) {
    const up = local(B("arm1"), p), lo = local(B("fore0"), p);
    const [a, m, f] = hinge((1.12 - lo[1] - (up[1] - 1.12)) / 2, 0.05);
    const a1 = smooth(1.36, 1.22, up[1]);
    const f1 = smooth(1.08, 0.9, lo[1]);
    parts.push(["arm0", wa * a * (1 - a1)], ["arm1", wa * a * a1], ["elbow", wa * m], ["fore0", wa * f * (1 - f1)], ["fore1", wa * f * f1]);
  }
  const th = local(B("thigh"), p);
  if (wl > 0) {
    const lo = local(B("shin"), p);
    const [a, m, f] = hinge((0.5 - lo[1] - (th[1] - 0.5)) / 2, 0.065);
    const a1 = smooth(0.92, 0.78, th[1]);
    parts.push(["hip0", wl * a * (1 - a1)], ["thigh", wl * a * a1], ["knee", wl * m], ["shin", wl * f]);
  }
  // Clothes and hair are stored as a soft value, so their edges stay smooth: + shorts, - hair, 0.5 = the edge.
  const edge = (d: number) => clamp(0.5 + d / 0.05);
  let mat = 0;
  if (y > 1.5) mat = -edge(hairDepth(p));
  else if (wa < 0.5) mat = edge(Math.min(1.0 - y, wl > 0.02 && y < 0.95 ? th[1] - 0.755 : 1));
  const near = [...(dT < 0.05 ? torsoShapes : []), ...(dA < 0.05 ? armShapes : []), ...(dL < 0.05 ? legShapes : [])];
  return { w: W(parts), m: muscleOf(p, near), mat };
}

const box = (c: V3, r: number): [V3, V3] => [sub(c, [r, r, r]), add(c, [r, r, r])];
const handBone = B("hand");
const gripW = add(handBone.o, apply(handBone.r, [-0.015, -0.055, 0.004]));
const meshes = {
  body: mesh(body, [0, 0.05, -0.35], [0.95, 1.82, 0.75], 0.0115, true, bodyAttrs),
  hand: mesh(handF, ...box(gripW, 0.09), 0.0062, false, () => ({ w: W([["hand", 1]]), m: [-1, -1, 0, 0], mat: 0 })),
  shoe: mesh(shoeF, ...box(add(footBone.o, apply(footBone.r, [0, -0.02, 0.065])), 0.16), 0.0095, false, (p) => {
    const c = local(footBone, p);
    const t = smooth(0.095, 0.145, c[2]) * (1 - smooth(0.07, 0.1, c[1]));
    return { w: W([["foot", 1 - t], ["toe", t]]), m: [-1, -1, 0, 0], mat: 3 + clamp(0.5 + (c[1] - 0.017) / 0.02) };
  }),
};

/**
 * File: u32 vertex count, u32 index count, then 20 bytes per vertex and u16 indices.
 * Only the left half is stored; the app mirrors it.
 * Vertex: pos 3×i16 (0.1 mm), clothes u8, muscle value 1 u8, normal 3×i8, muscles 2×u4,
 * 4 bones u8, 3 weights u8 (the 4th is the rest), muscle value 2 u8.
 */
export function buildBody() {
  const all = Object.values(meshes);
  const nv = all.reduce((s, m) => s + m.v.length, 0);
  const ni = all.reduce((s, m) => s + m.idx.length, 0);
  if (nv > 32000) throw new Error("too many vertices");
  const buf = new ArrayBuffer(8 + nv * 20 + ni * 2);
  const dv = new DataView(buf);
  dv.setUint32(0, nv, true);
  dv.setUint32(4, ni, true);
  let o = 8, base = 0;
  for (const m of all) for (const v of m.v) {
    v.p.forEach((x, i) => dv.setInt16(o + i * 2, Math.round(x * 10000), true));
    dv.setUint8(o + 6, Math.round((v.mat + 1) * 50));
    dv.setUint8(o + 7, Math.round(v.m[2] * 255));
    v.n.forEach((x, i) => dv.setInt8(o + 8 + i, Math.round(x * 127)));
    dv.setUint8(o + 11, ((v.m[0] & 15) << 4) | (v.m[1] & 15));
    let left = 255;
    v.w.forEach(([b, w], i) => {
      const q = i === v.w.length - 1 ? left : Math.min(left, Math.round(w * 255));
      left -= q;
      dv.setUint8(o + 12 + i, b);
      if (i < 3) dv.setUint8(o + 16 + i, q);
    });
    dv.setUint8(o + 19, Math.round(v.m[3] * 255));
    o += 20;
  }
  for (const m of all) {
    for (const i of m.idx) { dv.setUint16(o, i + base, true); o += 2; }
    base += m.v.length;
  }
  return { data: new Uint8Array(buf), info: Object.fromEntries(Object.entries(meshes).map(([k, m]) => [k, [m.v.length, m.idx.length / 3]])) };
}
