import { add, lerp, mix, mul, norm, rotX, type V3 } from "./math";
import { arc, armTo, dir, flat, hammer, hang, onChest, onHips, pivotOf, via, type Base } from "./poses";
import { ball, box, disc, dumbbell, rod, type Part } from "./scene";
import { both, cable, flatBench, flipX, handle, rope, sit, stand, tower } from "./gear";
import type { Pose } from "./skeleton";
import type { Demo } from "./types";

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


const chestRow: Demo = {
  view: { yaw: 118, pitch: 16, target: [0, 0.78, 0.25], height: 2.0 },
  tempo: [1.0, 0.4, 1.7, 0.3],
  labels: ["Lengan lurus", "Siku ke belakang"],
  at: (t) => {
    const base: Base = { hips: [0, 0.93, -0.12], pitch: 48, neck: -14, legL: { ankle: [0.15, 0.185, -0.22], knee: [0.15, 0, 1], yaw: 8 } };
    const r = rotX(48);
    const start = hang(base, 0.22, 0.42, r[1], { back: -10 }).grip;
    const end = onHips(base, [0.27, 1.17, 0.13]);
    const pivot = pivotOf(start, end, -0.95, 0.22);
    const grip = arc(start, end, pivot, t);
    const pad = onHips(base, [0, 1.3, 0.155]);
    return {
      pose: { ...base, armL: { grip, axis: r[1], elbow: [0.35, 0.5, -1], back: lerp(-10, 16, t) } },
      parts: [
        box(pad, [0.24, 0.42, 0.065], "pad", r), rod(add(pad, mul(r[2], 0.03)), [0, 0.06, 0.62], 0.03, "frame"),
        box([0, 0.03, 0.35], [0.08, 0.06, 1.7], "frame"), box([0, 0.03, 1.15], [0.6, 0.06, 0.08], "frame"), box([0, 0.03, -0.4], [0.6, 0.06, 0.08], "frame"),
        box([0, 0.1, -0.18], [0.56, 0.05, 0.36], "dark", rotX(0)), box([0, 0.05, -0.18], [0.3, 0.08, 0.2], "frame"),
        ...both((s) => {
          const g: V3 = [s * grip[0], grip[1], grip[2]], p: V3 = [s * 0.3, pivot[1], pivot[2]];
          const mid = add(mul(g, 0.45), mul(p, 0.55));
          return [handle(g, r[1], 0.07), rod(add(g, mul(r[1], 0.07)), p, 0.02, "steel"), disc(add(mid, [s * 0.06, 0, 0]), [1, 0, 0], 0.12, 0.05, "rubber"), rod(p, [s * 0.3, 0.05, pivot[2]], 0.028, "frame")];
        }),
      ],
    };
  },
};

const wideRow: Demo = {
  view: { yaw: 132, pitch: 16, target: [0, 0.68, 0.45], height: 2.0 },
  tempo: [1.1, 0.5, 1.7, 0.3],
  labels: ["Lengan lurus", "Bar di dada bawah"],
  at: (t) => {
    const base: Base = { hips: [0, 0.5, 0], pitch: lerp(9, -3, t), spine: lerp(3, -4, t), neck: lerp(-4, 2, t), legL: { ankle: [0.15, 0.4, 0.74], knee: [0.15, 1, 0.1], yaw: 5, pitch: -28 } };
    const end = onChest(base, [0, 1.24, 0.13]);
    const start: V3 = [0, 0.96, 0.7];
    const bar = mix(start, end, t);
    const grip: V3 = [0.39, bar[1], bar[2]];
    const tw = tower(0, 1.3, 0.86, 1, t * 0.4, 1.5);
    const r = rotX(-28);
    return {
      pose: { ...base, armL: { grip, axis: [-1, 0, 0], elbow: [1, -0.25, -0.5], back: lerp(-10, 16, t) } },
      parts: [
        ...tw.parts, cable(tw.from, [0, bar[1], bar[2] + 0.08]), rod([0, bar[1], bar[2] + 0.08], bar, 0.012, "steel"), rod([-0.52, bar[1], bar[2]], [0.52, bar[1], bar[2]], 0.0145, "steel"),
        box([0, 0.345, 0.02], [0.32, 0.07, 0.5], "pad"), box([0, 0.27, 0.4], [0.08, 0.06, 1.3], "frame"), box([0, 0.13, -0.15], [0.07, 0.26, 0.07], "frame"), box([0, 0.025, -0.15], [0.42, 0.05, 0.07], "frame"),
        ...both((s) => [box([s * 0.15, 0.36, 0.83], [0.15, 0.03, 0.3], "dark", [r[0], r[1], r[2]])]), box([0, 0.33, 0.86], [0.4, 0.04, 0.04], "frame"),
      ],
    };
  },
};

const reversePecDeck: Demo = {
  view: { yaw: 146, pitch: 16, target: [0, 0.95, 0.1], height: 2.15 },
  tempo: [1.1, 0.4, 1.8, 0.3],
  labels: ["Lengan di depan", "Buka ke belakang"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: 3, neck: -2, legL: sit(0.24, 0.36) };
    const az = lerp(6, 90, t);
    const armL = armTo(base, flat(az, -5), flat(az - 14, -3), [0, 1, 0], { back: lerp(-8, 14, t) });
    const g = armL.grip;
    return {
      pose: { ...base, armL },
      parts: [
        box([0, 1.02, 0.185], [0.2, 0.46, 0.065], "pad"), box([0, 0.95, 0.3], [0.1, 1.9, 0.12], "frame"), box([0, 1.84, 0.16], [0.5, 0.07, 0.3], "frame"),
        box([0, 0.415, 0.0], [0.32, 0.065, 0.34], "pad"), box([0, 0.2, 0.0], [0.07, 0.38, 0.07], "frame"), box([0, 0.025, 0.1], [0.08, 0.05, 0.8], "frame"), box([0, 0.025, -0.25], [0.45, 0.05, 0.07], "frame"), box([0, 0.025, 0.45], [0.45, 0.05, 0.07], "frame"),
        ...both((s) => {
          const above: V3 = [s * g[0], 1.72, g[2]];
          return [disc([s * 0.2, 1.76, 0.06], [0, 1, 0], 0.045, 0.09, "dark"), rod([s * 0.2, 1.72, 0.06], above, 0.018, "steel"), rod(above, [s * g[0], g[1] - 0.08, g[2]], 0.0155, "steel"), handle([s * g[0], g[1], g[2]], [0, 1, 0], 0.07)];
        }),
      ],
    };
  },
};

const STAND: Base = { hips: [0, 0.945, 0], pitch: 1, legL: stand(0.12) };

const ezCurl: Demo = {
  view: { yaw: 36, pitch: 9, target: [0, 0.95, 0.04], height: 2.05 },
  tempo: [1.1, 0.3, 1.8, 0.35],
  labels: ["Lengan hampir lurus", "Bar di depan bahu"],
  at: (t) => {
    const f = lerp(16, 142, t), e = hammer(f);
    const armL = armTo(STAND, dir(lerp(2, 8, t), 3), dir(f, 2), add([1, 0, 0], mul(e, 0.32)));
    const g = armL.grip, a = armL.axis;
    const p = (k: number): V3 => add(g, mul(a, k));
    const inner = p(-0.075), outer = p(0.075);
    const c: V3 = add([0, inner[1], inner[2]], mul(e, 0.035));
    const end: V3 = add([0.27, outer[1], outer[2]], mul(e, -0.035));
    const far: V3 = [0.56, end[1], end[2]];
    const x = (v: V3, d: number): V3 => [d, v[1], v[2]];
    return {
      pose: { ...STAND, armL },
      parts: [rod(x(c, -0.05), x(c, 0.05), 0.014, "steel"), ...both((s) => {
        const m = (v: V3): V3 => (s < 0 ? flipX(v) : v);
        return [rod(m(x(c, 0.05)), m(inner), 0.014, "steel"), rod(m(inner), m(outer), 0.014, "steel"), rod(m(outer), m(end), 0.014, "steel"), rod(m(end), m(far), 0.017, "steel"), disc(m(x(end, 0.4)), [1, 0, 0], 0.12, 0.04, "rubber"), disc(m(x(end, 0.435)), [1, 0, 0], 0.085, 0.03, "dark"), disc(m(x(end, 0.465)), [1, 0, 0], 0.03, 0.02, "steel")];
      })],
    };
  },
};

const dbCurl = (hammerGrip: boolean): Demo => ({
  view: { yaw: 40, pitch: 9, target: [0, 0.93, 0.04], height: 2.0 },
  tempo: [1.1, 0.3, 1.8, 0.35],
  labels: ["Lengan lurus", hammerGrip ? "Naik sampai bahu" : "Telapak menghadap atas"],
  at: (t) => {
    const f = lerp(8, 140, t);
    const turn = hammerGrip ? 0 : Math.min(0.9, t * 1.6);
    const axis = norm(add(mul(hammer(f), Math.cos((turn * Math.PI) / 2)), [Math.sin((turn * Math.PI) / 2), 0, 0]));
    const armL = armTo(STAND, dir(lerp(0, 7, t), 6), dir(f, 5), axis);
    return { pose: { ...STAND, armL }, parts: [...dumbbell(armL.grip, armL.axis), ...dumbbell(flipX(armL.grip), flipX(armL.axis))] };
  },
});

const ropeCurl: Demo = {
  view: { yaw: 58, pitch: 9, target: [0, 0.95, 0.28], height: 2.15 },
  tempo: [1.1, 0.3, 1.8, 0.35],
  labels: ["Lengan hampir lurus", "Tali di depan bahu"],
  at: (t) => {
    const f = lerp(28, 138, t);
    const armL = armTo(STAND, dir(lerp(6, 10, t), 2), dir(f, lerp(-14, -8, t)), hammer(f));
    const g = armL.grip;
    const tw = tower(0, 0.78, 0.2, 1, t * 0.4, 1.8);
    const knot = add([0, g[1], g[2]], mul(norm(add(tw.from, [0, -g[1], -g[2]])), 0.13));
    return { pose: { ...STAND, armL }, parts: [...tw.parts, cable(tw.from, knot), ball(knot, 0.02, "steel"), ...rope(knot, g, mul(armL.axis, -1))] };
  },
};

const oneArmRow: Demo = {
  view: { yaw: 72, pitch: 22, target: [0, 0.62, 0.1], height: 1.75 },
  tempo: [1.0, 0.35, 1.7, 0.3],
  labels: ["Lengan lurus ke bawah", "Tarik ke pinggul"],
  at: (t) => {
    const base: Base = { hips: [0, 0.905, -0.05], pitch: 80, neck: -12, legL: { ankle: [0.24, 0.085, -0.12], knee: [0.15, 0, 1], yaw: 8 }, legR: { ankle: [-0.13, 0.5, -0.44], knee: [0, -1, 0.9], pitch: 150 } };
    const start = hang(base, 0.22, 0.46, [0, 0, 1], { back: -8 }).grip;
    const grip = via(start, [0.25, 0.55, 0.36], [0.23, 0.84, 0.17], t);
    return {
      pose: { ...base, armL: { grip, axis: [0, lerp(0, 0.15, t), 1], elbow: [0.25, 1, -0.7], back: lerp(-8, 14, t) }, armR: { grip: [-0.2, 0.495, 0.5], axis: [0.35, 0, 1], elbow: [-1, 0, -0.6] } },
      parts: [...flatBench(0.1, 1.2).map((p) => ({ ...p, o: add(p.o, [-0.15, 0, 0]) })), ...dumbbell(grip, [0, lerp(0, 0.15, t), 1], 0.066)],
    };
  },
};

const pullUp: Demo = {
  view: { yaw: 146, pitch: 6, target: [0, 1.22, 0.05], height: 2.9 },
  tempo: [1.2, 0.3, 1.9, 0.35],
  labels: ["Lengan hampir lurus", "Dada ke arah bar"],
  at: (t) => {
    const y = lerp(1.055, 1.5, t);
    const base: Base = { hips: [0, y, lerp(0, -0.05, t)], pitch: lerp(-2, -10, t), spine: lerp(0, -8, t), neck: lerp(-10, -4, t), legL: { ankle: [0.1, y - 0.46, -0.36], knee: [0.05, -1, 0.9], pitch: 150 } };
    const pad = y - 0.54;
    return {
      pose: { ...base, armL: { grip: [0.36, 2.18, 0.08], axis: [-1, 0, 0], elbow: [0.6, -1, -0.1], up: lerp(5, -7, t), back: lerp(0, 12, t) } },
      parts: [
        rod([-0.55, 2.18, 0.08], [0.55, 2.18, 0.08], 0.0155, "steel"),
        ...both((s) => [rod([s * 0.55, 2.18, 0.08], [s * 0.55, 2.18, 0.5], 0.02, "steel"), box([s * 0.55, 1.12, 0.52], [0.07, 2.24, 0.07], "frame"), box([s * 0.55, 0.03, 0.15], [0.07, 0.06, 0.95], "frame")]),
        box([0, 2.2, 0.52], [1.1, 0.07, 0.07], "frame"), box([0, 0.03, 0.52], [1.1, 0.06, 0.07], "frame"),
        box([0, pad, -0.12], [0.42, 0.07, 0.34], "pad"), rod([0, pad - 0.04, -0.05], [0, pad - 0.12, 0.5], 0.03, "steel"), box([0, 1.12, 0.52], [0.06, 2.1, 0.05], "frame"),
        box([0, 0.3, 0.6], [0.28, 0.48, 0.1], "stack"), box([0, 0.68 + (1 - t) * 0.3, 0.6], [0.28, 0.26, 0.1], "stack"),
      ],
    };
  },
};

const machineRow: Demo = {
  view: { yaw: 122, pitch: 13, target: [0, 0.86, 0.3], height: 2.15 },
  tempo: [1.0, 0.4, 1.7, 0.3],
  labels: ["Lengan lurus", "Tulang belikat rapat"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: 4, neck: -3, legL: sit(0.24, 0.4) };
    const start: V3 = [0.23, 0.96, 0.69], end: V3 = [0.27, 0.86, 0.17];
    const pivot = pivotOf(start, end, -0.85, 0.27);
    const grip = arc(start, end, pivot, t);
    return {
      pose: { ...base, armL: { grip, axis: [0, 1, 0.1], elbow: [0.3, -0.6, -1], back: lerp(-12, 16, t) } },
      parts: [
        box([0, 1.0, 0.195], [0.22, 0.36, 0.065], "pad"), rod([0, 0.98, 0.22], [0, 0.98, 0.84], 0.028, "frame"),
        box([0, 0.415, 0], [0.32, 0.065, 0.34], "pad"), box([0, 0.2, 0], [0.07, 0.38, 0.07], "frame"), box([0, 0.025, 0.3], [0.08, 0.05, 1.1], "frame"), box([0, 0.025, -0.24], [0.45, 0.05, 0.07], "frame"),
        ...both((s) => [box([s * 0.27, 0.9, 0.86], [0.06, 1.8, 0.07], "frame"), handle([s * grip[0], grip[1], grip[2]], [0, 1, 0.1], 0.075), rod([s * grip[0], grip[1] + 0.07, grip[2] + 0.01], [s * 0.27, pivot[1], pivot[2]], 0.02, "steel"), rod([s * 0.27, pivot[1], pivot[2]], [s * 0.27, pivot[1], 0.86], 0.025, "frame")]),
        box([0, 0.03, 0.86], [0.62, 0.06, 0.08], "frame"), box([0, 1.77, 0.86], [0.6, 0.06, 0.07], "frame"),
        box([0, 0.3, 0.94], [0.28, 0.48, 0.1], "stack"), box([0, 0.68 + t * 0.35, 0.94], [0.28, 0.26, 0.1], "stack"),
      ],
    };
  },
};

const rearFly: Demo = {
  view: { yaw: 38, pitch: 30, target: [0, 0.68, 0.14], height: 1.85 },
  tempo: [1.0, 0.3, 1.7, 0.3],
  labels: ["Dumbbell di bawah dada", "Buka ke samping"],
  at: (t) => {
    const base: Base = { hips: [0, 0.86, -0.22], pitch: 72, spine: -2, neck: -12, legL: { ankle: [0.13, 0.085, -0.05], knee: [0.15, 0, 1], yaw: 8 } };
    const a = lerp(-4, 80, t);
    const armL = armTo(base, dir(6, a), dir(10, a - 14), [0, 0.1, 1], { back: lerp(-8, 14, t) });
    return { pose: { ...base, armL }, parts: [...dumbbell(armL.grip, armL.axis, 0.052), ...dumbbell(flipX(armL.grip), flipX(armL.axis), 0.052)] };
  },
};

export const PULL_DEMOS: Record<string, Demo> = {
  "chest-supported-row": chestRow,
  "lat-pulldown": latPulldown,
  "wide-grip-seated-cable-row": wideRow,
  "reverse-pec-deck": reversePecDeck,
  "ez-bar-curl": ezCurl,
  "hammer-curl": dbCurl(true),
  "one-arm-dumbbell-row": oneArmRow,
  "assisted-pull-up": pullUp,
  "machine-row": machineRow,
  "bent-over-dumbbell-rear-delt-fly": rearFly,
  "dumbbell-curl": dbCurl(false),
  "cable-rope-curl": ropeCurl,
};
