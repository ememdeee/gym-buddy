import { RAD, add, apply, lerp, mul, rotX, sub, type V3 } from "./math";
import { dir, hang, legTo, onChest, onHips, via, type Base } from "./poses";
import { barbell, box, disc, dumbbell, rod, type Part } from "./scene";
import { both, cable, flipX, handle, seatBack } from "./gear";
import { solve, type Pose } from "./skeleton";
import type { Demo } from "./types";

const backSquat: Demo = {
  view: { yaw: 52, pitch: 9, target: [0, 0.87, -0.08], height: 2.15 },
  tempo: [1.8, 0.2, 1.3, 0.5],
  labels: ["Berdiri", "Paha sejajar lantai"],
  at: (t) => {
    const yaw = 22;
    const lean = { pitch: lerp(4, 36, t), spine: lerp(-2, -4, t), neck: lerp(0, -14, t), legL: { ankle: [0.17, 0.085, 0] as V3, knee: [Math.sin(yaw * RAD), 0, Math.cos(yaw * RAD)] as V3, yaw } };
    const rest: V3 = [0, 1.475, -0.083];
    const hipY = lerp(0.93, 0.445, t);
    // The bar travels straight up and down above the middle of the foot.
    const free = onChest({ ...lean, hips: [0, hipY, 0] }, rest);
    const base = { ...lean, hips: [0, hipY, 0.035 - free[2]] as V3 };
    const bar = onChest(base, rest);
    const pose: Pose = { ...base, armL: { grip: [0.37, bar[1], bar[2]], axis: [-1, 0, 0], elbow: [0.35, -1, -0.45], back: 14, up: 2, wrist: 0 } };
    const parts: Part[] = [...barbell(bar)];
    for (const s of [-1, 1]) parts.push(
      box([s * 0.56, 0.8, -0.5], [0.06, 1.6, 0.06], "frame"),
      box([s * 0.56, 0.025, -0.3], [0.06, 0.05, 0.8], "frame"),
      box([s * 0.56, 0.76, -0.17], [0.045, 0.045, 0.62], "dark"),
    );
    parts.push(box([0, 0.025, -0.66], [1.1, 0.05, 0.06], "frame"));
    return { pose, parts };
  },
};


const smithSquat: Demo = {
  view: { yaw: 52, pitch: 9, target: [0, 0.98, -0.02], height: 2.35 },
  tempo: [1.8, 0.2, 1.3, 0.5],
  labels: ["Berdiri", "Paha sejajar lantai"],
  at: (t) => {
    const yaw = 18;
    const lean = { pitch: lerp(2, 24, t), spine: lerp(-2, -3, t), neck: lerp(0, -8, t), legL: { ankle: [0.17, 0.085, 0.1] as V3, knee: [Math.sin(yaw * RAD), 0, 1] as V3, yaw } };
    const rest: V3 = [0, 1.475, -0.083];
    const y = lerp(0.915, 0.46, t);
    const free = onChest({ ...lean, hips: [0, y, 0] }, rest);
    const base: Base = { ...lean, hips: [0, y, -0.02 - free[2]] };
    const bar = onChest(base, rest);
    return {
      pose: { ...base, armL: { grip: [0.37, bar[1], bar[2]], axis: [-1, 0, 0], elbow: [0.35, -1, -0.35], back: 14, up: 2 } },
      parts: [
        ...barbell(bar, [1, 0, 0], 0.18),
        ...both((s) => [
          rod([s * 0.56, 0.06, bar[2]], [s * 0.56, 1.98, bar[2]], 0.016, "steel"), box([s * 0.56, bar[1], bar[2]], [0.06, 0.1, 0.07], "dark"),
          box([s * 0.56, 1.0, -0.42], [0.06, 2.0, 0.06], "frame"), box([s * 0.56, 0.03, -0.1], [0.07, 0.06, 0.85], "frame"), box([s * 0.56, 1.98, -0.2], [0.06, 0.06, 0.5], "frame"),
          box([s * 0.56, 0.74, bar[2]], [0.075, 0.05, 0.075], "dark"),
        ]),
        box([0, 1.98, -0.42], [1.12, 0.06, 0.06], "frame"), box([0, 0.03, -0.5], [1.12, 0.06, 0.06], "frame"),
      ],
    };
  },
};

const gobletSquat: Demo = {
  view: { yaw: 42, pitch: 10, target: [0, 0.86, 0.02], height: 2.0 },
  tempo: [1.8, 0.25, 1.3, 0.4],
  labels: ["Berdiri", "Siku di antara lutut"],
  at: (t) => {
    const yaw = 26;
    const lean = { pitch: lerp(2, 25, t), spine: lerp(0, -4, t), neck: lerp(0, -10, t), legL: { ankle: [0.18, 0.085, 0] as V3, knee: [Math.sin(yaw * RAD) * 1.15, 0, 1] as V3, yaw } };
    const y = lerp(0.925, 0.42, t);
    const free = onChest({ ...lean, hips: [0, y, 0] }, [0, 1.3, 0.05]);
    const base: Base = { ...lean, hips: [0, y, 0.05 - free[2]] };
    const g = onChest(base, [0.05, 1.31, 0.225]);
    return { pose: { ...base, armL: { grip: g, axis: [0, 0.12, -1], elbow: [0.35, -1, 0.1] } }, parts: dumbbell([0, g[1] - 0.04, g[2]], [0, 1, 0], 0.07) };
  },
};

const rdl = (db: boolean): Demo => ({
  view: { yaw: db ? 100 : 112, pitch: 10, target: [0, 0.85, 0.02], height: 2.05 },
  tempo: [1.9, 0.25, 1.3, 0.4],
  labels: ["Berdiri tegak", "Pinggul ke belakang"],
  at: (t) => {
    const base: Base = { hips: [0, lerp(0.935, 0.85, t), lerp(0.0, -0.27, t)], pitch: lerp(3, 66, t), spine: lerp(0, -3, t), neck: lerp(0, -16, t), legL: { ankle: [0.11, 0.085, 0], knee: [0.08, 0, 1], yaw: 6 } };
    // The weight slides down close to the thighs, knees and shins.
    const z = via([0, 0, 0.125], [0, 0, 0.135], [0, 0, 0.09], t)[2];
    const armL = hang(base, db ? 0.2 : 0.27, db ? z + 0.03 : z, [-1, 0, 0]);
    const g = armL.grip;
    return { pose: { ...base, armL }, parts: db ? [...dumbbell(g, [1, 0, 0]), ...dumbbell(flipX(g), [1, 0, 0])] : barbell([0, g[1], g[2]]) };
  },
});

const legPress: Demo = {
  view: { yaw: 64, pitch: 14, target: [0, 0.7, 0.3], height: 2.2 },
  tempo: [1.8, 0.25, 1.2, 0.4],
  labels: ["Kaki hampir lurus", "Lutut ke arah dada"],
  at: (t) => {
    const tilt = 45, back = -50;
    const base: { hips: V3; pitch: number } = { hips: [0, 0.42, -0.1], pitch: back };
    const hip = onHips(base, [0.095, 0.92, 0]);
    const rail: V3 = [0, Math.sin(tilt * RAD), Math.cos(tilt * RAD)];
    const up: V3 = [0, Math.cos(tilt * RAD), -Math.sin(tilt * RAD)];
    const along = (d: number, h: number, x = 0): V3 => add([x, hip[1], hip[2]], add(mul(rail, d), mul(up, h)));
    const d = lerp(0.81, 0.44, t);
    const ankle = along(d, 0.06, 0.15);
    const r = rotX(-135);
    const b = rotX(back);
    const plate = along(d + 0.115, 0.1);
    return {
      pose: { ...base, spine: 4, neck: 14, armL: { grip: [0.31, 0.42, -0.06], axis: [0, 0.6, 0.8], elbow: [0.5, 0.2, -1] }, legL: { ankle, knee: [0.3, 1, -0.6], yaw: 8, pitch: -135 } },
      parts: [
        box(plate, [0.62, 0.05, 0.5], "dark", r),
        ...both((s) => [
          rod(along(0.25, -0.38, s * 0.36), along(1.35, -0.38, s * 0.36), 0.025, "steel"), box(along(d + 0.17, -0.12, s * 0.36), [0.05, 0.06, 0.58], "frame", r),
          disc(along(d + 0.24, -0.27, s * 0.5), [1, 0, 0], 0.17, 0.05, "rubber"), disc(along(d + 0.24, -0.27, s * 0.55), [1, 0, 0], 0.12, 0.035, "dark"),
          rod(along(1.33, -0.38, s * 0.36), [s * 0.36, 0.03, along(1.33, -0.38)[2]], 0.028, "frame"), box([s * 0.36, 0.03, 0.42], [0.06, 0.06, 1.75], "frame"),
          handle([s * 0.31, 0.42, -0.06], [0, 0.6, 0.8], 0.08), rod([s * 0.31, 0.4, -0.1], [s * 0.36, 0.05, -0.1], 0.018, "frame"),
        ]),
        rod(along(d + 0.24, -0.27, -0.58), along(d + 0.24, -0.27, 0.58), 0.02, "steel"),
        box(add(base.hips, add(mul(b[1], 0.33), mul(b[2], -0.145))), [0.36, 0.86, 0.07], "pad", b), box(add(base.hips, [0, -0.17, 0.1]), [0.36, 0.07, 0.34], "pad", rotX(-20)),
        rod(add(base.hips, add(mul(b[1], 0.6), mul(b[2], -0.18))), [0, 0.04, -0.75], 0.028, "frame"), box([0, 0.12, -0.05], [0.08, 0.24, 0.08], "frame"), box([0, 0.03, -0.45], [0.72, 0.06, 0.07], "frame"), box([0, 0.03, 1.28], [0.72, 0.06, 0.07], "frame"), box([0, 0.03, -0.3], [0.07, 0.05, 0.9], "frame"),
      ],
    };
  },
};

const hackSquat: Demo = {
  view: { yaw: 62, pitch: 9, target: [0, 0.92, -0.12], height: 2.35 },
  tempo: [1.8, 0.25, 1.3, 0.4],
  labels: ["Kaki hampir lurus", "Turun dalam"],
  at: (t) => {
    const lean = -28, r = rotX(lean);
    const ankle: V3 = [0.16, 0.3, 0.3];
    // Hips slide along the rail; feet stay on the plate, a bit in front.
    const hips = sub(add([0, ankle[1], ankle[2]], add(mul(r[1], lerp(0.84, 0.42, t)), mul(r[2], -0.13))), [0, 0, 0]);
    const base = { hips, pitch: lean };
    const p = (x: number, y: number, z: number): V3 => add(hips, apply(r, [x, y, z]));
    const foot = add([0, ankle[1], ankle[2]], add(mul(r[1], -0.115), mul(r[2], 0.05)));
    const grip = p(0.27, 0.5, 0.17);
    return {
      pose: { ...base, neck: 14, armL: { grip, axis: mul(r[2], -1), elbow: [0.5, -1, 0.3] }, legL: { ankle, knee: [0.35, 0.3, 1], yaw: 12, pitch: lean } },
      parts: [
        box(p(0, 0.28, -0.145), [0.38, 0.92, 0.07], "pad", r), box(foot, [0.66, 0.04, 0.44], "dark", r),
        ...both((s) => [
          box(p(s * 0.13, 0.555, 0.0), [0.11, 0.07, 0.24], "pad", r), handle([s * grip[0], grip[1], grip[2]], r[2], 0.07), rod(p(s * 0.27, 0.5, 0.1), p(s * 0.27, 0.5, -0.17), 0.016, "steel"),
          rod(add([s * 0.36, foot[1], foot[2]], mul(r[2], -0.27)), add([s * 0.36, foot[1], foot[2]], add(mul(r[1], 1.85), mul(r[2], -0.27))), 0.027, "steel"),
          box(p(s * 0.3, 0.1, -0.19), [0.18, 0.1, 0.06], "frame", r), disc(p(s * 0.5, 0.1, -0.2), [1, 0, 0], 0.17, 0.05, "rubber"), rod(p(s * 0.36, 0.1, -0.2), p(s * 0.58, 0.1, -0.2), 0.02, "steel"),
          box([s * 0.36, 0.03, -0.2], [0.07, 0.06, 1.35], "frame"),
          rod(add([s * 0.36, foot[1], foot[2]], add(mul(r[1], 1.8), mul(r[2], -0.27))), [s * 0.36, 0.05, -0.82], 0.028, "frame"),
          rod([s * 0.3, foot[1], foot[2]], [s * 0.36, 0.05, foot[2] + 0.05], 0.025, "frame"),
        ]),
        box([0, 0.03, -0.84], [0.76, 0.06, 0.07], "frame"), box([0, 0.03, 0.46], [0.76, 0.06, 0.07], "frame"),
      ],
    };
  },
};

/** Seat of the leg extension / seated curl machine. */
const legSeat = (hips: V3): Part[] => [
  ...seatBack(hips, -14, 0.66, 0.34),
  box([0, hips[1] - 0.155, hips[2] + 0.12], [0.36, 0.07, 0.46], "pad"),
  ...both((s) => [rod([s * 0.25, hips[1] - 0.17, hips[2] - 0.07], [s * 0.25, hips[1] - 0.075, hips[2] - 0.07], 0.014, "steel"), handle([s * 0.25, hips[1] - 0.06, hips[2] - 0.07], [0, 0, 1], 0.07)]),
  rod([-0.25, hips[1] - 0.17, hips[2] + 0.05], [0.25, hips[1] - 0.17, hips[2] + 0.05], 0.014, "steel"),
];
/** Swinging arm with the roller, turning around the knee. */
const legArm = (knee: V3, shin: number, side: number, x: number): Part[] => {
  const s = dir(shin), n: V3 = [0, -s[2], s[1]];
  const at = (d: number, h: number, px: number): V3 => add([px, knee[1], knee[2]], add(mul(s, d), mul(n, h)));
  // n points to the calf side.
  return [disc([x, knee[1], knee[2]], [1, 0, 0], 0.075, 0.05, "dark"), rod(at(0, 0, x), at(0.35, side * 0.1, x), 0.022, "steel"), rod(at(0.35, side * 0.1, x), at(0.35, side * 0.1, -0.2), 0.014, "steel"), rod(at(0.35, side * 0.1, -0.2), at(0.35, side * 0.1, 0.2), 0.05, "pad")];
};

const seatedLeg = (curl: boolean): Demo => ({
  view: { yaw: 62, pitch: 10, target: [0, 0.76, 0.2], height: 1.85 },
  tempo: curl ? [1.1, 0.35, 1.8, 0.3] : [1.1, 0.45, 1.8, 0.3],
  labels: curl ? ["Kaki lurus", "Tumit ke bawah bangku"] : ["Lutut ditekuk", "Kaki lurus"],
  at: (t) => {
    const base = { hips: [0, 0.68, 0] as V3, pitch: -14 };
    const shin = curl ? lerp(80, -22, t) : lerp(-8, 82, t);
    const leg = legTo(base, 88, shin, 3, curl ? -8 : -4);
    const knee = add(onHips(base, [0, 0.92, 0]), mul(dir(88), 0.42));
    return {
      pose: { ...base, neck: 8, armL: { grip: [0.25, 0.62, -0.07], axis: [0, 0, 1], elbow: [0.3, 0.1, -1] }, legL: leg },
      parts: [
        ...legSeat(base.hips), ...legArm(knee, shin, curl ? 1 : -1, -0.3),
        box([-0.3, 0.32, knee[2]], [0.06, 0.6, 0.07], "frame"), box([-0.15, 0.03, knee[2] - 0.2], [0.36, 0.06, 0.07], "frame"), box([-0.3, 0.03, knee[2] - 0.05], [0.07, 0.06, 0.4], "frame"),
        ...(curl ? [rod([-0.3, knee[1] + 0.125, knee[2] - 0.1], [0.2, knee[1] + 0.125, knee[2] - 0.1], 0.05, "pad"), rod([-0.3, knee[1] + 0.12, knee[2] - 0.1], [-0.3, knee[1], knee[2]], 0.02, "steel")] : []),
      ],
    };
  },
});

const lyingCurl: Demo = {
  view: { yaw: 74, pitch: 17, target: [0, 0.55, -0.16], height: 2.05 },
  tempo: [1.1, 0.35, 2.4, 0.3],
  labels: ["Kaki hampir lurus", "Tumit ke arah bokong"],
  at: (t) => {
    const base = { hips: [0, 0.66, 0] as V3, pitch: 88 };
    const bend = lerp(8, 112, t);
    // Face down: thighs point back, shins swing up.
    const leg = legTo(base, -90, -90 - bend, 1, 8);
    const knee = add(onHips(base, [0, 0.92, 0]), mul(dir(-90), 0.42));
    return {
      pose: { ...base, neck: -18, armL: { grip: [0.2, 0.37, 0.72], axis: [-0.2, 0, -1], elbow: [1, -0.5, 0.2] }, legL: leg },
      parts: [
        box([0, 0.515, 0.18], [0.36, 0.07, 1.12], "pad"), box([0, 0.45, 0.14], [0.08, 0.06, 1.1], "frame"),
        box([0, 0.23, 0.5], [0.07, 0.4, 0.07], "frame"), box([0, 0.23, -0.25], [0.07, 0.4, 0.07], "frame"), box([0, 0.03, 0.1], [0.08, 0.06, 1.1], "frame"), box([0, 0.03, 0.62], [0.5, 0.06, 0.07], "frame"), box([-0.1, 0.03, -0.42], [0.6, 0.06, 0.07], "frame"),
        ...both((s) => [handle([s * 0.2, 0.37, 0.72], [s * 0.2, 0, 0.98], 0.07), rod([0, 0.44, 0.62], [s * 0.19, 0.37, 0.66], 0.014, "steel")]),
        ...legArm(knee, -90 - bend, 1, -0.28), box([-0.28, 0.33, knee[2]], [0.06, 0.6, 0.07], "frame"),
      ],
    };
  },
};

/** Ankle position when the ball of the foot stays on a block. */
const onBlock = (ball: V3, pitch: number): V3 => sub(ball, apply(rotX(pitch), [0, -0.055, 0.125]));

const standingCalf: Demo = {
  view: { yaw: 116, pitch: 8, target: [0, 1.0, 0.08], height: 2.35 },
  tempo: [1.0, 0.9, 1.6, 0.4],
  labels: ["Tumit di bawah pijakan", "Jinjit setinggi mungkin"],
  at: (t) => {
    const pitch = lerp(-18, 36, t);
    const ankle = onBlock([0.1, 0.19, 0.1], pitch);
    const hips: V3 = [0, ankle[1] + 0.86, lerp(0.02, 0.05, t)];
    const grip: V3 = [0.23, hips[1] + 0.5, hips[2] + 0.2];
    const top = hips[1] + 0.565;
    return {
      pose: { hips, pitch: 1, armL: { grip, axis: [-1, 0, 0], elbow: [0.5, -1, 0] }, legL: { ankle, knee: [0.02, 0, 1], pitch, toe: -pitch } },
      parts: [
        box([0, 0.08, 0.17], [0.5, 0.16, 0.22], "dark"), box([0, 0.03, 0.35], [0.62, 0.06, 0.9], "frame"),
        ...both((s) => [box([s * 0.13, top, hips[2] - 0.01], [0.12, 0.08, 0.26], "pad"), rod([s * 0.13, top + 0.02, hips[2] + 0.1], [s * 0.13, top + 0.02, 0.62], 0.02, "steel"), handle([s * grip[0], grip[1], grip[2]], [1, 0, 0], 0.075), rod([s * 0.16, grip[1], grip[2]], [s * 0.13, top + 0.02, grip[2] + 0.05], 0.014, "steel"), box([s * 0.2, 1.05, 0.68], [0.06, 2.1, 0.07], "frame")]),
        box([0, top + 0.02, 0.62], [0.34, 0.09, 0.08], "dark"), box([0, 2.07, 0.68], [0.46, 0.06, 0.07], "frame"),
        box([0, 0.33, 0.7], [0.26, 0.5, 0.1], "stack"), box([0, 0.73 + (ankle[1] - 0.2), 0.7], [0.26, 0.26, 0.1], "stack"), cable([0, 0.86 + (ankle[1] - 0.2), 0.7], [0, 2.04, 0.7]),
      ],
    };
  },
};

const seatedCalf: Demo = {
  view: { yaw: 104, pitch: 10, target: [0, 0.68, 0.18], height: 1.75 },
  tempo: [1.0, 0.9, 1.6, 0.4],
  labels: ["Tumit turun penuh", "Jinjit tinggi"],
  at: (t) => {
    const pitch = lerp(-18, 34, t);
    const ankle = onBlock([0.11, 0.17, 0.5], pitch);
    const base: Base = { hips: [0, 0.6, 0], pitch: 3, legL: { ankle, knee: [0.03, 1, 0.5], pitch, toe: -pitch } };
    const knee = solve({ ...base, armL: { grip: [0.2, 0.9, 0.3], axis: [0, 1, 0], elbow: [1, 0, 0] } }).left.knee;
    const pad: V3 = [0, knee[1] + 0.095, knee[2] - 0.07];
    const grip: V3 = [0.09, pad[1] + 0.17, pad[2] + 0.03];
    return {
      pose: { ...base, armL: { grip, axis: [0, 1, 0], elbow: [0.4, -1, -0.4] } },
      parts: [
        box(pad, [0.36, 0.075, 0.14], "pad"), box([0, pad[1] + 0.06, pad[2]], [0.3, 0.05, 0.06], "frame"),
        ...both((s) => [handle([s * grip[0], grip[1], grip[2]], [0, 1, 0], 0.1)]),
        rod([0, pad[1] + 0.06, pad[2]], [0, 0.62, 0.98], 0.025, "steel"), rod([0, 0.62, 0.98], [0, 0.05, 0.98], 0.03, "frame"),
        rod([-0.3, (pad[1] + 0.68) / 2, 0.68], [0.3, (pad[1] + 0.68) / 2, 0.68], 0.02, "steel"), ...both((s) => [disc([s * 0.2, (pad[1] + 0.68) / 2, 0.68], [1, 0, 0], 0.13, 0.05, "rubber")]),
        box([0, 0.07, 0.56], [0.46, 0.14, 0.2], "dark"), box([0, 0.03, 0.35], [0.08, 0.06, 1.3], "frame"), box([0, 0.03, -0.22], [0.5, 0.06, 0.07], "frame"), box([0, 0.03, 0.98], [0.5, 0.06, 0.07], "frame"),
        box([0, 0.445, -0.01], [0.34, 0.07, 0.36], "pad"), box([0, 0.22, -0.02], [0.08, 0.4, 0.08], "frame"),
      ],
    };
  },
};

const splitSquat: Demo = {
  view: { yaw: 64, pitch: 10, target: [0, 0.82, -0.12], height: 2.05 },
  tempo: [1.8, 0.2, 1.2, 0.4],
  labels: ["Berdiri satu kaki", "Paha depan sejajar lantai"],
  at: (t) => {
    const base: Base = {
      hips: [0.02, lerp(0.9, 0.54, t), lerp(0.03, -0.09, t)], pitch: lerp(6, 20, t), neck: lerp(-2, -10, t),
      legL: { ankle: [0.1, 0.085, 0.24], knee: [0.08, 0, 1], yaw: 4 },
      legR: { ankle: [-0.11, 0.535, -0.7], knee: [-0.05, -1, 0.7], pitch: 155 },
    };
    const s = hang(base, 0.27, base.hips[2] + lerp(0.06, 0.17, t), [0, 0, 1]);
    const right: V3 = [-s.grip[0] + 0.03, s.grip[1], s.grip[2]];
    return {
      pose: { ...base, armL: s, armR: { ...s, grip: right, elbow: [-0.3, 0, -1] } },
      parts: [...dumbbell(s.grip, [0, 0, 1]), ...dumbbell(right, [0, 0, 1]), box([0, 0.405, -0.76], [0.9, 0.07, 0.28], "pad"), box([0, 0.35, -0.76], [0.8, 0.05, 0.07], "frame"), ...both((q) => [box([q * 0.34, 0.18, -0.76], [0.06, 0.32, 0.06], "frame"), box([q * 0.34, 0.025, -0.76], [0.07, 0.05, 0.36], "frame")])],
    };
  },
};

export const LEG_DEMOS: Record<string, Demo> = {
  "barbell-back-squat": backSquat,
  "romanian-deadlift": rdl(false),
  "leg-press": legPress,
  "leg-curl": lyingCurl,
  "leg-extension": seatedLeg(false),
  "standing-calf-raise": standingCalf,
  "hack-squat": hackSquat,
  "smith-machine-squat": smithSquat,
  "dumbbell-romanian-deadlift": rdl(true),
  "goblet-squat": gobletSquat,
  "seated-leg-curl": seatedLeg(true),
  "bulgarian-split-squat": splitSquat,
  "seated-calf-raise": seatedCalf,
};
