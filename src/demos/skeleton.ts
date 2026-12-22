import { ID, RAD, add, angleDeg, apply, axisAngle, between, clamp, cross, dot, len, mirror, mm, mul, norm, perp, rotX, rotY, rotZ, slerp, sub, type M3, type V3 } from "./math";

/**
 * The demo figure's skeleton. Meters, y is up, the figure faces +z and its left side is +x.
 * Everything is written for the LEFT side; the right side is solved in a mirror.
 * "Canonical" = standing straight, arms hanging, palms facing the thighs.
 */
export const J = {
  hips: [0, 0.95, 0], spine: [0, 1.05, -0.02], chest: [0, 1.2, -0.02], neck: [0, 1.46, -0.02], head: [0, 1.56, 0],
  clav: [0.025, 1.42, 0], shoulder: [0.19, 1.42, -0.01], elbow: [0.19, 1.12, -0.01], wrist: [0.19, 0.86, -0.01], grip: [0.175, 0.778, -0.004],
  hip: [0.095, 0.92, 0], knee: [0.095, 0.5, 0], ankle: [0.095, 0.085, 0], toe: [0.095, 0.03, 0.125],
} satisfies Record<string, V3> as Record<string, V3>;

export const UPPER_ARM = 0.3;
export const FOREARM = 0.26;
export const THIGH = 0.42;
export const SHIN = 0.415;

/** Bones: 5 in the middle, then 13 per side (left first). */
export const CENTER = ["hips", "spine", "chest", "neck", "head"] as const;
export const SIDE = ["clav", "arm0", "arm1", "elbow", "fore0", "fore1", "hand", "hip0", "thigh", "knee", "shin", "foot", "toe"] as const;
export type CenterBone = (typeof CENTER)[number];
export type SideBone = (typeof SIDE)[number];
export const BONES = CENTER.length + SIDE.length * 2;

/** p_world = r * (p_canonical - joint) + o */
export interface Bone { r: M3; o: V3; j: V3 }

export interface Arm {
  /** Center of the closed hand. */
  grip: V3;
  /** Direction the thumb side points along the bar/handle. */
  axis: V3;
  /** Direction the elbow points. */
  elbow: V3;
  /** Bend of the wrist in degrees (+ = knuckles back). */
  wrist?: number;
  /** Shoulder blade: up (+) / down (-) and back (+) / forward (-) in degrees. */
  up?: number;
  back?: number;
}
export interface Leg {
  ankle: V3;
  /** Direction the knee points. */
  knee: V3;
  /** Toes out (+), and toes down (+) / up (-), in degrees. */
  yaw?: number;
  pitch?: number;
  toe?: number;
}
export interface Pose {
  hips: V3;
  /** Lean of the pelvis: + forward, - backward (-90 = lying on the back). */
  pitch?: number;
  yaw?: number;
  roll?: number;
  /** Extra forward bend (+) or arch (-) of the spine, spread over it. */
  spine?: number;
  twist?: number;
  neck?: number;
  armL: Arm;
  /** Missing = mirror image of the left side. */
  armR?: Arm;
  legL: Leg;
  legR?: Leg;
}

export interface SideInfo {
  shoulder: V3; elbow: V3; wrist: V3; grip: V3; hip: V3; knee: V3; ankle: V3;
  /** Degrees of bend; 0 = straight. */
  elbowBend: number; kneeBend: number;
  /** Forearm rotation from neutral, + = palm turned down/back. */
  forearmTwist: number;
  wristBend: number;
  /** How far the target was out of reach, in meters. */
  armMiss: number; legMiss: number;
}
export interface Solved { bones: Bone[]; left: SideInfo; right: SideInfo; chest: Bone; head: Bone }

const at = (b: Bone, p: V3): V3 => add(apply(b.r, sub(p, b.j)), b.o);
export const boneAt = at;

function twoBone(root: V3, target: V3, a: number, b: number, pole: V3) {
  const raw = sub(target, root);
  const dist = len(raw);
  const d = clamp(dist, Math.abs(a - b) + 0.02, (a + b) * 0.9995);
  const dir = norm(raw);
  const side = perp(pole, dir);
  const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const sin = Math.sqrt(1 - cos * cos);
  const mid = add(root, add(mul(dir, a * cos), mul(side, a * sin)));
  const end = add(root, mul(dir, d));
  return { mid, end, u: norm(sub(mid, root)), f: norm(sub(end, mid)), side, miss: Math.abs(dist - d) };
}

/** Bind direction of the arm: held out to the side, half-way in its range of motion. */
const BIND_ARM: V3 = norm([Math.sin(75 * RAD), -Math.cos(75 * RAD), 0.12]);

function solveArm(chest: Bone, arm: Arm) {
  let u: V3 = apply(chest.r, [0.3, -0.95, 0]);
  let f: V3 = norm(sub(arm.grip, at(chest, J.shoulder)));
  const axis = norm(arm.axis);
  let clav: Bone = chest;
  let ik!: ReturnType<typeof twoBone>;
  let hand!: M3;
  const handOff = sub(J.grip, J.wrist);
  for (let i = 0; i < 8; i++) {
    // The shoulder blade follows the arm up.
    const elev = angleDeg(u, apply(chest.r, [0, -1, 0]));
    const up = Math.max(0, elev - 40) * 0.17 + (arm.up ?? 0);
    const r = mm(chest.r, mm(rotZ(up), rotY(arm.back ?? 0)));
    clav = { r, o: at(chest, J.clav), j: J.clav };
    const s = at(clav, J.shoulder);
    let d = perp(f, axis);
    if (arm.wrist) d = apply(axisAngle(axis, arm.wrist), d);
    const y = mul(d, -1);
    hand = [cross(y, axis), y, axis];
    const w = sub(arm.grip, apply(hand, handOff));
    ik = twoBone(s, w, UPPER_ARM, FOREARM, arm.elbow);
    u = ik.u;
    f = ik.f;
  }
  const s = at(clav, J.shoulder);
  const bend = angleDeg(u, f);
  const y1 = mul(u, -1);
  const z1 = bend > 4 ? perp(f, u) : perp(mul(ik.side, -1), u);
  const arm1: M3 = [cross(y1, z1), y1, z1];
  const yf = mul(f, -1);
  const xf = perp(arm1[0], yf);
  const fore0: M3 = [xf, yf, cross(xf, yf)];
  const hz = perp(hand[2], yf);
  const twist = Math.atan2(dot(cross(fore0[2], hz), yf), dot(fore0[2], hz)) / RAD;
  const fore1 = mm(axisAngle(yf, twist * 0.9), fore0);
  // Shoulder end of the arm: swing only, with half of the arm's own rotation.
  const bindW = apply(clav.r, BIND_ARM);
  const swing = mm(between(bindW, u), mm(clav.r, bindArmFrame()));
  const arm0 = slerp(swing, arm1, 0.5);
  const bones: Partial<Record<SideBone, Bone>> = {
    clav,
    arm0: { r: arm0, o: s, j: J.shoulder },
    arm1: { r: arm1, o: s, j: J.shoulder },
    elbow: { r: slerp(arm1, fore0, 0.5), o: ik.mid, j: J.elbow },
    fore0: { r: fore0, o: ik.mid, j: J.elbow },
    fore1: { r: fore1, o: ik.mid, j: J.elbow },
    hand: { r: hand, o: ik.end, j: J.wrist },
  };
  return { bones, shoulder: s, elbow: ik.mid, wrist: ik.end, elbowBend: bend, forearmTwist: twist, wristBend: angleDeg(mul(hand[1], -1), f), armMiss: ik.miss };
}

function bindArmFrame(): M3 {
  const y = mul(BIND_ARM, -1);
  const z = perp([0, 0, 1], y);
  return [cross(y, z), y, z];
}

function solveLeg(hips: Bone, leg: Leg) {
  const h = at(hips, J.hip);
  const ik = twoBone(h, leg.ankle, THIGH, SHIN, leg.knee);
  const y = mul(ik.u, -1);
  const bend = angleDeg(ik.u, ik.f);
  const z = bend > 4 ? perp(mul(ik.f, -1), ik.u) : perp(ik.side, ik.u);
  const thigh: M3 = [cross(y, z), y, z];
  const ys = mul(ik.f, -1);
  const xs = perp(thigh[0], ys);
  const shin: M3 = [xs, ys, cross(xs, ys)];
  const foot = mm(rotY(leg.yaw ?? 0), rotX(leg.pitch ?? 0));
  const footBone: Bone = { r: foot, o: ik.end, j: J.ankle };
  const bones: Partial<Record<SideBone, Bone>> = {
    hip0: { r: slerp(hips.r, thigh, 0.5), o: h, j: J.hip },
    thigh: { r: thigh, o: h, j: J.hip },
    knee: { r: slerp(thigh, shin, 0.5), o: ik.mid, j: J.knee },
    shin: { r: shin, o: ik.mid, j: J.knee },
    foot: footBone,
    toe: { r: mm(foot, rotX(leg.toe ?? 0)), o: at(footBone, J.toe), j: J.toe },
  };
  return { bones, hip: h, knee: ik.mid, ankle: ik.end, kneeBend: bend, legMiss: ik.miss };
}

const mirM = (m: M3): M3 => [[m[0][0], -m[0][1], -m[0][2]], [-m[1][0], m[1][1], m[1][2]], [-m[2][0], m[2][1], m[2][2]]];
/** The mirrored bone, still for mirrored canonical points. */
const mirBone = (b: Bone): Bone => ({ r: mirM(b.r), o: mirror(b.o), j: mirror(b.j) });
const mirArm = (a: Arm): Arm => ({ ...a, grip: mirror(a.grip), axis: mirror(a.axis), elbow: mirror(a.elbow) });
const mirLeg = (l: Leg): Leg => ({ ...l, ankle: mirror(l.ankle), knee: mirror(l.knee) });

export function solve(p: Pose): Solved {
  const root = mm(rotY(p.yaw ?? 0), mm(rotX(p.pitch ?? 0), rotZ(p.roll ?? 0)));
  const hips: Bone = { r: root, o: p.hips, j: J.hips };
  const bend = p.spine ?? 0;
  const tw = p.twist ?? 0;
  const spine: Bone = { r: mm(root, mm(rotY(tw / 2), rotX(bend / 2))), o: at(hips, J.spine), j: J.spine };
  const chest: Bone = { r: mm(root, mm(rotY(tw), rotX(bend))), o: at(spine, J.chest), j: J.chest };
  const neck: Bone = { r: mm(chest.r, rotX((p.neck ?? 0) / 2)), o: at(chest, J.neck), j: J.neck };
  const head: Bone = { r: mm(chest.r, rotX(p.neck ?? 0)), o: at(neck, J.head), j: J.head };

  const mChest = mirBone(chest);
  const mHips = mirBone(hips);
  const aL = solveArm(chest, p.armL);
  const aR = solveArm(mChest, p.armR ? mirArm(p.armR) : p.armL);
  const lL = solveLeg(hips, p.legL);
  const lR = solveLeg(mHips, p.legR ? mirLeg(p.legR) : p.legL);
  const info = (a: typeof aL, l: typeof lL, arm: Arm, f: (v: V3) => V3): SideInfo => ({
    shoulder: f(a.shoulder), elbow: f(a.elbow), wrist: f(a.wrist), grip: f(arm.grip), hip: f(l.hip), knee: f(l.knee), ankle: f(l.ankle),
    elbowBend: a.elbowBend, kneeBend: l.kneeBend, forearmTwist: a.forearmTwist, wristBend: a.wristBend, armMiss: a.armMiss, legMiss: l.legMiss,
  });
  const left = { ...aL.bones, ...lL.bones } as Record<SideBone, Bone>;
  const right = { ...aR.bones, ...lR.bones } as Record<SideBone, Bone>;
  return {
    bones: [hips, spine, chest, neck, head, ...SIDE.map((n) => left[n]), ...SIDE.map((n) => mirBone(right[n]))],
    left: info(aL, lL, p.armL, (v) => v),
    right: info(aR, lR, p.armR ? mirArm(p.armR) : p.armL, mirror),
    chest, head,
  };
}

/** The pose the body mesh is built in: joints half-way, so both extremes deform evenly. */
export function bindPose(): Solved {
  const s: V3 = [0.19, 1.42, -0.01];
  // Rough targets; the exact pose does not matter as long as it is the same on both ends.
  const e = add(s, mul(BIND_ARM, UPPER_ARM));
  const f = norm([0.55, -0.1, 0.8]);
  const w = add(e, mul(f, FOREARM));
  const thigh = norm([0.12, -0.72, 0.62]);
  const k = add(J.hip, mul(thigh, THIGH));
  const a = add(k, mul(norm([0.02, -0.93, -0.32]), SHIN));
  return solve({
    hips: J.hips,
    armL: { grip: add(w, mul(f, 0.082)), axis: [0.1, 1, 0.05], elbow: [0.5, -0.1, -1], up: 0 },
    legL: { ankle: a, knee: [0.1, 0.2, 1] },
  });
}

/** 3x4 skin matrices (rows), ready for the shader: world = M * bindPosition. */
export function skinMatrices(pose: Solved, bind: Solved, out = new Float32Array(BONES * 12)): Float32Array {
  for (let i = 0; i < BONES; i++) {
    const p = pose.bones[i];
    const b = bind.bones[i];
    const bt: M3 = [[b.r[0][0], b.r[1][0], b.r[2][0]], [b.r[0][1], b.r[1][1], b.r[2][1]], [b.r[0][2], b.r[1][2], b.r[2][2]]];
    const m = mm(p.r, bt);
    const o = sub(p.o, apply(m, b.o));
    for (let r = 0; r < 3; r++) out.set([m[0][r], m[1][r], m[2][r], o[r]], i * 12 + r * 4);
  }
  return out;
}
export { ID };
