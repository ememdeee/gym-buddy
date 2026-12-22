import { RAD, add, lerp, mix, mul, norm, type V3 } from "./math";
import { arc, armTo, dir, flat, hammer, onChest, pivotOf, via, type Base } from "./poses";
import { ball, barbell, box, disc, dumbbell, rod, type Part } from "./scene";
import { both, cable, flatBench, flipX, handle, rope, seatBack, sit, stand, tower } from "./gear";
import type { Pose } from "./skeleton";
import type { Demo } from "./types";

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

const pairOf = (grip: V3, axis: V3, r?: number) => [...dumbbell(grip, axis, r), ...dumbbell(flipX(grip), flipX(axis), r)];

const dumbbellBench: Demo = {
  view: { yaw: 46, pitch: 20, target: [0.02, 0.56, -0.14], height: 1.95 },
  tempo: [1.8, 0.25, 1.1, 0.4],
  labels: ["Lengan lurus", "Sejajar dada"],
  at: (t) => {
    const grip = via([0.2, 1.13, -0.45], [0.35, 0.95, -0.42], [0.41, 0.7, -0.36], t);
    const axis = norm(mix([-1, 0, 0.12], [-1, 0, 0.35], t));
    const pose: Pose = { hips: [0, 0.555, 0], pitch: -83, spine: -13, neck: 8, armL: { grip, axis, elbow: [0.45, -1, 0.4], back: 12, up: -6 }, legL: { ankle: [0.27, 0.085, 0.4], knee: [0.35, 1, 0.5], yaw: 20 } };
    return { pose, parts: [...flatBench(), ...pairOf(grip, axis)] };
  },
};

const inclineDumbbell: Demo = {
  view: { yaw: 52, pitch: 16, target: [0, 0.72, -0.12], height: 2.0 },
  tempo: [1.8, 0.25, 1.1, 0.4],
  labels: ["Lengan lurus", "Sejajar dada atas"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: -58, spine: -4, neck: 6, legL: sit(0.25, 0.43) };
    const grip = via([0.2, 1.4, -0.36], [0.36, 1.2, -0.34], [0.41, 0.95, -0.28], t);
    const axis = norm(mix([-1, 0, 0.1], [-1, 0, 0.3], t));
    return { pose: { ...base, armL: { grip, axis, elbow: [0.5, -1, 0.35], back: 10, up: -5 } }, parts: [...seatBack(base.hips, -58, 0.86), ...pairOf(grip, axis)] };
  },
};

const seatedPress: Demo = {
  view: { yaw: 32, pitch: 8, target: [0, 0.92, 0], height: 2.25 },
  tempo: [1.1, 0.25, 1.7, 0.4],
  labels: ["Setinggi telinga", "Lengan lurus"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: -9, spine: 0, neck: 6, legL: sit(0.24, 0.42) };
    const grip = via([0.41, 1.25, 0.02], [0.39, 1.5, 0.0], [0.22, 1.725, -0.04], t);
    return { pose: { ...base, armL: { grip, axis: [-1, 0, 0.15], elbow: [0.6, -1, 0.45] } }, parts: [...seatBack(base.hips, -9, 0.74), ...pairOf(grip, norm([-1, 0, 0.15]))] };
  },
};

/** Machine arms: a bar from the pivot to each handle. */
const pressArms = (grip: V3, pivot: V3): Part[] => both((s) => {
  const p: V3 = [s * pivot[0], pivot[1], pivot[2]], g: V3 = [s * (grip[0] + 0.09), grip[1], grip[2]];
  return [rod(p, g, 0.022, "steel"), rod([s * (grip[0] - 0.08), grip[1], grip[2]], g, 0.0165, "dark"), disc(p, [1, 0, 0], 0.05, 0.07, "dark")];
});

const machineShoulder: Demo = {
  view: { yaw: 38, pitch: 9, target: [0, 0.9, -0.18], height: 2.3 },
  tempo: [1.1, 0.25, 1.7, 0.4],
  labels: ["Setinggi telinga", "Dorong ke atas"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: -8, spine: 0, neck: 5, legL: sit(0.22, 0.42) };
    const a: V3 = [0.36, 1.25, 0.05], b: V3 = [0.3, 1.71, -0.02], pivot: V3 = [0.42, 1.3, -0.85];
    const grip = arc(a, b, pivot, t);
    return {
      pose: { ...base, armL: { grip, axis: [-1, 0, 0], elbow: [0.6, -1, 0.35] } },
      parts: [
        ...seatBack(base.hips, -8, 0.74), ...pressArms(grip, pivot),
        ...both((s) => [box([s * 0.42, 0.67, -0.92], [0.07, 1.3, 0.07], "frame")]),
        box([0, 1.3, -0.92], [0.84, 0.07, 0.07], "frame"), box([0, 0.03, -0.92], [0.9, 0.06, 0.08], "frame"), box([0, 0.03, -0.6], [0.07, 0.05, 0.6], "frame"),
        box([0, 0.3, -0.92], [0.28, 0.46, 0.1], "stack"), box([0, 0.66 + t * 0.25, -0.92], [0.28, 0.26, 0.1], "stack"),
      ],
    };
  },
};

const inclineMachine: Demo = {
  view: { yaw: 52, pitch: 10, target: [0, 0.88, -0.05], height: 2.15 },
  tempo: [1.1, 0.25, 1.7, 0.4],
  labels: ["Setinggi dada atas", "Dorong ke depan atas"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: -28, spine: -2, neck: 16, legL: sit(0.24, 0.43) };
    const a: V3 = [0.36, 1.1, 0.06], b: V3 = [0.25, 1.38, 0.24], pivot = pivotOf(a, b, 0.85, 0.42);
    const grip = arc(a, b, pivot, t);
    return {
      pose: { ...base, armL: { grip, axis: [-1, 0, 0], elbow: [0.6, -1, -0.1], back: 6, up: -3 } },
      parts: [
        ...seatBack(base.hips, -28, 0.8), ...pressArms(grip, pivot),
        ...both((s) => [box([s * 0.42, pivot[1] / 2, pivot[2] - 0.07], [0.07, pivot[1] + 0.08, 0.07], "frame"), disc([s * 0.5, pivot[1] - 0.02, pivot[2] + 0.3], [1, 0, 0], 0.13, 0.05, "rubber")]),
        box([0, pivot[1], pivot[2] - 0.07], [0.84, 0.07, 0.07], "frame"), box([0, 0.03, pivot[2] - 0.07], [0.9, 0.06, 0.08], "frame"),
      ],
    };
  },
};

/** Hugging motion with the elbow locked at a small bend. */
const hug = (base: Base, t: number, wide: number, extra = {}) => armTo(base, flat(lerp(wide, 4, t), -10), flat(lerp(wide - 26, -23, t), -8), [0, 1, 0.05], extra);

const cableFly: Demo = {
  view: { yaw: 24, pitch: 10, target: [0, 0.98, 0], height: 2.3 },
  tempo: [1.2, 0.35, 1.8, 0.3],
  labels: ["Lengan terbuka", "Bertemu di depan dada"],
  at: (t) => {
    const base: Base = { hips: [0, 0.915, 0], pitch: 9, neck: -6, legL: { ankle: [0.11, 0.085, 0.2], knee: [0.1, 0, 1], yaw: 6 }, legR: { ankle: [-0.12, 0.1, -0.24], knee: [-0.1, 0, 1], yaw: -8, pitch: 14, toe: -14 } };
    const armL = hug(base, t, 84, { back: lerp(10, -8, t) });
    return {
      pose: { ...base, armL },
      parts: [
        ...both((s) => {
          const from: V3 = [s * 0.97, 1.42, -0.04], g: V3 = [s * armL.grip[0], armL.grip[1], armL.grip[2]];
          const ring = add(g, mul(norm(add(from, mul(g, -1))), 0.09));
          return [
            box([s * 1.03, 1.05, -0.04], [0.07, 2.1, 0.07], "frame"), box([s * 1.03, 0.03, -0.04], [0.12, 0.06, 0.6], "frame"),
            box([s * 0.99, 1.42, -0.04], [0.06, 0.12, 0.08], "dark"), cable(from, ring),
            rod(ring, add(g, [0, 0.055, 0]), 0.006, "dark"), rod(ring, add(g, [0, -0.055, 0]), 0.006, "dark"), handle(g, [0, 1, 0], 0.058),
          ];
        }),
      ],
    };
  },
};

const pecDeck: Demo = {
  view: { yaw: 30, pitch: 14, target: [0, 0.92, 0], height: 2.35 },
  tempo: [1.2, 0.4, 1.8, 0.3],
  labels: ["Lengan terbuka", "Pegangan bertemu"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: -5, neck: 3, legL: sit(0.24, 0.42) };
    const armL = hug(base, t, 84, { back: lerp(12, -4, t) });
    return {
      pose: { ...base, armL },
      parts: [
        ...seatBack(base.hips, -5, 0.74),
        box([0, 0.95, -0.36], [0.12, 1.9, 0.1], "frame"), box([0, 1.84, -0.18], [0.5, 0.07, 0.4], "frame"),
        ...swingArms(armL.grip, [0.2, 1.8, -0.06]),
      ],
    };
  },
};

/** Pec-deck arms: they swing around a vertical post and carry an upright handle. */
function swingArms(grip: V3, pivot: V3): Part[] {
  return both((s) => {
    const p: V3 = [s * pivot[0], pivot[1], pivot[2]], g: V3 = [s * grip[0], grip[1], grip[2]];
    const above: V3 = [g[0], pivot[1] - 0.06, g[2]];
    return [disc([p[0], p[1] - 0.04, p[2]], [0, 1, 0], 0.045, 0.09, "dark"), rod([p[0], p[1] - 0.06, p[2]], above, 0.02, "steel"), rod(above, add(g, [0, -0.08, 0]), 0.0155, "steel"), handle(g, [0, 1, 0], 0.07)];
  });
}

const cableLateral: Demo = {
  view: { yaw: 20, pitch: 9, target: [-0.05, 0.93, 0], height: 2.15 },
  tempo: [1.0, 0.25, 1.7, 0.3],
  labels: ["Tangan di depan paha", "Setinggi bahu"],
  at: (t) => {
    const base: Base = { hips: [0, 0.94, 0], pitch: 3, legL: stand(0.12), legR: { ...stand(0.12), ankle: [-0.12, 0.085, 0], knee: [-0.17, 0, 1], yaw: -10 } };
    const a = lerp(3, 87, t) * RAD, r = 0.626;
    const grip: V3 = [0.19 + r * Math.sin(a), 1.425 - r * Math.cos(a), lerp(0.17, 0.12, t)];
    const axis = norm(mix([-0.5, 0, 1], [-0.25, -0.05, 1], t));
    const pull = norm(add([-0.68, 0.2, 0.2], mul(grip, -1)));
    const ring = add(grip, mul(pull, 0.09));
    return {
      pose: { ...base, armL: { grip, axis, elbow: [0.3, 0.1, -1], up: lerp(0, -4, t) }, armR: { grip: [-0.74, 1.12, 0.1], axis: [0, 1, 0], elbow: [-0.3, -1, -0.5] } },
      parts: [
        box([-0.74, 1.02, 0.1], [0.045, 2.04, 0.045], "frame"), box([-0.8, 0.03, 0.1], [0.3, 0.06, 0.5], "frame"),
        box([-0.92, 1.0, 0.1], [0.07, 2.0, 0.32], "frame"), box([-0.7, 0.2, 0.17], [0.07, 0.11, 0.09], "dark"),
        cable([-0.68, 0.2, 0.2], ring), rod(ring, add(grip, mul(axis, 0.055)), 0.006, "dark"), rod(ring, add(grip, mul(axis, -0.055)), 0.006, "dark"), handle(grip, axis, 0.058),
      ],
    };
  },
};

const pushdown = (withRope: boolean): Demo => ({
  view: { yaw: 58, pitch: 9, target: [0, 1.06, 0.2], height: 2.35 },
  tempo: [1.0, 0.35, 1.6, 0.3],
  labels: ["Siku ditekuk", withRope ? "Lurus, tali dibuka" : "Lengan lurus"],
  at: (t) => {
    const base: Base = { hips: [0, 0.935, 0], pitch: 9, neck: -4, legL: stand(0.12) };
    const f = lerp(108, 12, t);
    const armL = withRope
      ? armTo(base, dir(10, 3), dir(f, lerp(-22, 4, t)), hammer(f), { up: -4 })
      : armTo(base, dir(10, 3), dir(f, -4), [-1, 0, 0], { up: -4 });
    const tw = tower(0, 0.62, 2.0, 1, t * 0.4, 2.2);
    const g = armL.grip;
    const parts: Part[] = [...tw.parts];
    if (withRope) {
      const knot: V3 = [0, g[1] + lerp(0.12, 0.17, t), lerp(g[2] + 0.05, g[2] + 0.1, t)];
      parts.push(cable(tw.from, knot), ball(knot, 0.02, "steel"), ...rope(knot, g, armL.axis));
    } else {
      const knot: V3 = [0, g[1] + 0.09, g[2]];
      parts.push(cable(tw.from, knot), rod(knot, [0, g[1], g[2]], 0.01, "steel"), rod([-0.25, g[1], g[2]], [0.25, g[1], g[2]], 0.0145, "steel"));
    }
    return { pose: { ...base, armL }, parts };
  },
});

const overheadCable: Demo = {
  view: { yaw: 62, pitch: 8, target: [0, 1.02, -0.12], height: 2.35 },
  tempo: [1.1, 0.35, 1.7, 0.3],
  labels: ["Tangan di belakang kepala", "Lengan lurus"],
  at: (t) => {
    const base: Base = { hips: [0, 0.88, 0], pitch: 24, neck: -8, legL: { ankle: [0.11, 0.085, 0.3], knee: [0.1, 0, 1], yaw: 5 }, legR: { ankle: [-0.12, 0.11, -0.3], knee: [-0.1, 0, 1], yaw: -8, pitch: 20, toe: -20 } };
    const f = lerp(262, 152, t);
    const armL = armTo(base, dir(142, -3), dir(f, lerp(-10, -4, t)), hammer(f));
    const g = armL.grip;
    const tw = tower(0, -0.92, 1.45, -1, t * 0.4, 2.1);
    const knot = add([0, g[1], g[2]], mul(norm(add(tw.from, [0, -g[1], -g[2]])), 0.13));
    return { pose: { ...base, armL }, parts: [...tw.parts, cable(tw.from, knot), ball(knot, 0.02, "steel"), ...rope(knot, g, armL.axis)] };
  },
};

const dumbbellOverhead: Demo = {
  view: { yaw: 68, pitch: 8, target: [0, 0.92, 0], height: 2.25 },
  tempo: [1.7, 0.3, 1.1, 0.4],
  labels: ["Lengan lurus ke atas", "Di belakang kepala"],
  at: (t) => {
    const base: Base = { hips: [0, 0.57, 0], pitch: -2, neck: lerp(2, 6, t), legL: sit(0.22, 0.42) };
    const f = lerp(184, 292, t);
    const armL = armTo(base, dir(lerp(176, 170, t), -4), dir(f, lerp(-14, -16, t)), hammer(f));
    const g = armL.grip;
    return { pose: { ...base, armL }, parts: [...seatBack(base.hips, -2, 0.4), ...dumbbell([0, g[1] - 0.05, g[2]], [0, 1, 0], 0.062)] };
  },
};

const facePull: Demo = {
  view: { yaw: 128, pitch: 10, target: [0, 1.05, 0.28], height: 2.3 },
  tempo: [1.1, 0.4, 1.7, 0.3],
  labels: ["Lengan lurus ke depan", "Tali di dahi, siku tinggi"],
  at: (t) => {
    const base: Base = { hips: [0, 0.935, 0], pitch: 0, neck: 2, legL: { ankle: [0.12, 0.085, 0.1], knee: [0.1, 0, 1], yaw: 8 }, legR: { ankle: [-0.12, 0.085, -0.12], knee: [-0.1, 0, 1], yaw: -8 } };
    const armL = armTo(base, mix([0.02, 0.0, 1], [1, 0.08, -0.1], t), mix([-0.12, 0.2, 1], [-0.42, 0.56, 0.55], t), mix([-0.1, 1, -0.1], [-0.1, 0.65, -0.85], t), { back: lerp(-6, 14, t) });
    const g = armL.grip;
    const tw = tower(0, 1.05, 1.6, 1, t * 0.35, 2.15);
    const knot: V3 = [0, lerp(g[1], 1.6, 0.25), g[2] + lerp(0.12, 0.2, t)];
    return { pose: { ...base, armL }, parts: [...tw.parts, cable(tw.from, knot), ball(knot, 0.02, "steel"), ...rope(knot, g, armL.axis)] };
  },
};

const pullApart: Demo = {
  view: { yaw: 62, pitch: 26, target: [0, 0.95, 0.12], height: 2.1 },
  tempo: [1.1, 0.4, 1.6, 0.3],
  labels: ["Lengan di depan", "Band menyentuh dada"],
  at: (t) => {
    const base: Base = { hips: [0, 0.945, 0], pitch: 2, legL: stand(0.12) };
    const az = lerp(3, 86, t);
    const armL = armTo(base, flat(az, -4), flat(az - 9, -3), flat(az - 95), { back: lerp(-8, 14, t) });
    const g = armL.grip;
    const chest = onChest(base, [0.1, 1.375, 0.125]);
    const mid: V3 = [Math.min(0.1, g[0]), lerp(g[1], chest[1], t), Math.max(g[2] - 0.005, chest[2])];
    return { pose: { ...base, armL }, parts: [rod(flipX(mid), mid, 0.012, "band"), ...both((s) => [rod([s * mid[0], mid[1], mid[2]], [s * g[0], g[1], g[2]], 0.012, "band"), handle([s * g[0], g[1], g[2]], [s * armL.axis[0], armL.axis[1], armL.axis[2]], 0.055)])] };
  },
};

export const PUSH_DEMOS: Record<string, Demo> = {
  "barbell-bench-press": benchPress,
  "incline-dumbbell-press": inclineDumbbell,
  "seated-dumbbell-shoulder-press": seatedPress,
  "dumbbell-lateral-raise": lateralRaise,
  "cable-fly": cableFly,
  "triceps-rope-pushdown": pushdown(true),
  "overhead-cable-triceps-extension": overheadCable,
  "face-pull": facePull,
  "dumbbell-bench-press": dumbbellBench,
  "incline-machine-press": inclineMachine,
  "machine-shoulder-press": machineShoulder,
  "cable-lateral-raise": cableLateral,
  "pec-deck": pecDeck,
  "straight-bar-pushdown": pushdown(false),
  "dumbbell-overhead-extension": dumbbellOverhead,
  "band-pull-apart": pullApart,
};
