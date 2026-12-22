import { RAD, lerp, mix, type V3 } from "./math";
import { onChest, via } from "./poses";
import { barbell, box, disc, dumbbell, rod, type Part } from "./scene";
import type { Leg, Pose } from "./skeleton";
import type { Demo } from "./types";

const stand = (x = 0.12, yaw = 10): Leg => ({ ankle: [x, 0.085, 0], knee: [Math.sin(yaw * RAD), 0, 1], yaw });

const benchPress: Demo = {
  view: { yaw: 46, pitch: 20, target: [0.12, 0.52, -0.14], height: 2.1 },
  tempo: [1.7, 0.25, 1.1, 0.5],
  labels: ["Bar di atas", "Bar di dada"],
  at: (t) => {
    const bar = via([0, 1.1, -0.455], [0, 0.92, -0.38], [0, 0.705, -0.325], t);
    const pose: Pose = {
      hips: [0, 0.555, 0], pitch: -83, spine: -13, neck: 8,
      armL: { grip: [0.39, bar[1], bar[2]], axis: [-1, 0, 0], elbow: [0.45, -1, 0.45], back: 12, up: -6 },
      legL: { ankle: [0.27, 0.085, 0.4], knee: [0.35, 1, 0.5], yaw: 20 },
    };
    const parts: Part[] = [
      ...barbell(bar, [1, 0, 0], 0.17),
      box([0, 0.405, -0.36], [0.28, 0.07, 1.1], "pad"),
      box([0, 0.35, -0.36], [0.07, 0.05, 1.0], "frame"),
      box([0, 0.18, 0.05], [0.06, 0.34, 0.06], "frame"),
      box([0, 0.025, 0.05], [0.4, 0.05, 0.07], "frame"),
      box([0, 0.025, -0.78], [1.16, 0.05, 0.07], "frame"),
    ];
    for (const s of [-1, 1]) parts.push(
      box([s * 0.55, 0.57, -0.78], [0.06, 1.1, 0.06], "frame"),
      box([s * 0.55, 1.06, -0.72], [0.045, 0.03, 0.1], "dark"),
      box([s * 0.55, 1.095, -0.675], [0.045, 0.07, 0.02], "dark"),
    );
    return { pose, parts };
  },
};

const latPulldown: Demo = {
  view: { yaw: 148, pitch: 10, target: [0, 1.08, 0.2], height: 2.5 },
  tempo: [1.1, 0.35, 1.7, 0.4],
  labels: ["Lengan di atas", "Bar di dada atas"],
  at: (t) => {
    const base = {
      hips: [0, 0.575, 0] as V3, pitch: lerp(-4, -13, t), spine: lerp(2, -5, t), neck: lerp(-8, 2, t),
      legL: { ankle: [0.16, 0.085, 0.4] as V3, knee: [0.1, 1, 0.4] as V3, yaw: 8 },
    };
    const end = onChest(base, [0, 1.4, 0.115]);
    const bar = via([0, 1.66, 0.12], [0, 1.33, 0.17], end, t);
    const grip: V3 = [0.43, bar[1], bar[2]];
    const pose: Pose = { ...base, armL: { grip, axis: [-1, -0.12, 0], elbow: [0.5, -1, -0.15], up: lerp(5, -7, t), back: lerp(0, 12, t) } };
    const lift = 1.66 - bar[1];
    const parts: Part[] = [
      rod([-0.36, bar[1] + 0.008, bar[2]], [0.36, bar[1] + 0.008, bar[2]], 0.0135, "steel"),
      rod([0.36, bar[1] + 0.008, bar[2]], [0.54, bar[1] - 0.016, bar[2]], 0.0135, "dark"),
      rod([-0.36, bar[1] + 0.008, bar[2]], [-0.54, bar[1] - 0.016, bar[2]], 0.0135, "dark"),
      rod([0, bar[1], bar[2]], [0, bar[1] + 0.07, bar[2]], 0.012, "steel"),
      rod([0, bar[1] + 0.06, bar[2]], [0, 2.1, 0.17], 0.005, "cable"),
      disc([0, 2.1, 0.23], [1, 0, 0], 0.06, 0.03, "dark"),
      box([0, 2.18, 0.55], [0.07, 0.07, 0.86], "frame"),
      disc([0, 2.1, 0.9], [1, 0, 0], 0.06, 0.03, "dark"),
      rod([0, 2.1, 0.96], [0, 0.95 + lift, 0.96], 0.005, "cable"),
      box([0, 0.03, 0.4], [0.08, 0.06, 1.2], "frame"),
      box([0, 0.03, 0.96], [0.6, 0.06, 0.1], "frame"),
      box([0, 0.03, -0.18], [0.45, 0.06, 0.08], "frame"),
      box([0, 0.24, 0.02], [0.08, 0.38, 0.08], "frame"),
      box([0, 0.435, 0.03], [0.34, 0.07, 0.36], "pad"),
      box([0, 0.38, 0.5], [0.06, 0.68, 0.06], "frame"),
      box([0, 0.67, 0.42], [0.05, 0.05, 0.2], "frame"),
      rod([-0.27, 0.664, 0.31], [0.27, 0.664, 0.31], 0.055, "pad"),
      box([0, 0.36, 0.96], [0.26, 0.5, 0.12], "stack"),
      box([0, 0.78 + lift, 0.96], [0.26, 0.3, 0.12], "stack"),
    ];
    for (const s of [-1, 1]) parts.push(box([s * 0.19, 1.12, 0.96], [0.05, 2.2, 0.07], "frame"));
    return { pose, parts };
  },
};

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

const lateralRaise: Demo = {
  view: { yaw: 24, pitch: 14, target: [0, 0.9, 0], height: 2.05 },
  tempo: [1.0, 0.25, 1.7, 0.35],
  labels: ["Di samping badan", "Setinggi bahu"],
  at: (t) => {
    const a = lerp(9, 87, t) * RAD;
    const fwd = lerp(6, 16, t) * RAD;
    const r = 0.625;
    const grip: V3 = [0.2 + r * Math.sin(a) * Math.cos(fwd), 1.425 - r * Math.cos(a), 0.0 + r * Math.sin(a) * Math.sin(fwd) + 0.03];
    const axis: V3 = mix([0.12, 0, 1], [-0.28, -0.05, 1], t);
    const pose: Pose = { hips: [0, 0.945, 0], pitch: 3, armL: { grip, axis, elbow: [0.25, 0.1, -1], up: lerp(0, -4, t) }, legL: stand() };
    const parts = [...dumbbell(grip, axis), ...dumbbell([-grip[0], grip[1], grip[2]], [-axis[0], axis[1], axis[2]])];
    return { pose, parts };
  },
};

export const DEMOS: Record<string, Demo> = {
  "barbell-bench-press": benchPress,
  "lat-pulldown": latPulldown,
  "barbell-back-squat": backSquat,
  "dumbbell-lateral-raise": lateralRaise,
};
