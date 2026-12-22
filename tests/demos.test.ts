// @ts-expect-error the project has no Node types; vitest runs this in Node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXERCISES } from "../src/data/exercises";
import { DEMOS } from "../src/demos/defs";
import { len, sub, type V3 } from "../src/demos/math";
import { loopPosition } from "../src/demos/poses";
import { decodeBody } from "../src/demos/renderer";
import { BONES, bindPose, boneAt, skinMatrices, solve } from "../src/demos/skeleton";

const STEPS = Array.from({ length: 11 }, (_, i) => i / 10);

describe("movement demos", () => {
  it("every exercise has a demo, and every demo an exercise", () => {
    expect(Object.keys(DEMOS).sort()).toEqual(Object.keys(EXERCISES).sort());
  });

  it.each(Object.keys(DEMOS))("%s: a body can really do this", (id) => {
    let prev: V3[] | null = null;
    for (const t of STEPS) {
      const s = solve(DEMOS[id].at(t).pose);
      for (const [name, side] of [["left", s.left], ["right", s.right]] as const) {
        const at = `${id} ${name} t=${t}`;
        // Hands stay on the handle and feet on their spot.
        expect(side.armMiss, `${at}: hand off the handle`).toBeLessThan(0.006);
        expect(side.legMiss, `${at}: foot off its spot`).toBeLessThan(0.006);
        expect(side.elbowBend, `${at}: elbow`).toBeLessThan(150);
        expect(side.kneeBend, `${at}: knee`).toBeLessThan(145);
        expect(Math.abs(side.forearmTwist), `${at}: forearm rotation`).toBeLessThan(100);
        expect(side.wristBend, `${at}: wrist`).toBeLessThan(45);
      }
      // No jumps between frames.
      const now = [s.left.elbow, s.right.elbow, s.left.knee, s.right.knee, s.left.wrist, s.right.wrist, boneAt(s.head, [0, 1.67, 0])];
      for (const p of now) expect(p.every(Number.isFinite), `${id} t=${t}`).toBe(true);
      prev?.forEach((p, i) => expect(len(sub(p, now[i])), `${id} joint ${i} jumps at t=${t}`).toBeLessThan(0.16));
      prev = now;
    }
  });

  it.each(Object.keys(DEMOS))("%s: start and end look different", (id) => {
    const a = solve(DEMOS[id].at(0).pose), b = solve(DEMOS[id].at(1).pose);
    const moved = (["elbow", "wrist", "knee", "hip", "ankle"] as const).map((k) => len(sub(a.left[k], b.left[k])));
    expect(Math.max(...moved)).toBeGreaterThan(0.05);
    expect(DEMOS[id].labels[0]).not.toBe(DEMOS[id].labels[1]);
  });

  it("squat reaches parallel with the bar straight above the feet", () => {
    const d = DEMOS["barbell-back-squat"];
    const end = solve(d.at(1).pose).left;
    expect(end.hip[1]).toBeLessThanOrEqual(end.knee[1] + 0.02);
    const bars = STEPS.map((t) => d.at(t).parts[0].o[2]);
    expect(Math.max(...bars) - Math.min(...bars)).toBeLessThan(0.005);
  });

  it("bench press tucks the elbows about 45-60 degrees at the chest", () => {
    const s = solve(DEMOS["barbell-bench-press"].at(1).pose).left;
    const out = Math.abs(s.elbow[0] - s.shoulder[0]), down = Math.abs(s.elbow[2] - s.shoulder[2]);
    const deg = (Math.atan2(out, down) * 180) / Math.PI;
    expect(deg).toBeGreaterThan(40);
    expect(deg).toBeLessThan(62);
  });

  it("the loop goes start → end → start", () => {
    const tempo = [2, 0.5, 1, 0.5] as const;
    expect(loopPosition(0, tempo)).toBeCloseTo(0);
    expect(loopPosition(1, tempo)).toBeCloseTo(0.5);
    expect(loopPosition(2.2, tempo)).toBe(1);
    expect(loopPosition(3.9, tempo)).toBeCloseTo(0);
    expect(loopPosition(4 + 1, tempo)).toBeCloseTo(0.5);
  });

  it("body.bin fits the skeleton in the code", () => {
    const file = readFileSync("src/demos/body.bin");
    const { v, idx, floats } = decodeBody(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
    const n = v.length / floats;
    expect(Math.max(...idx.slice(0, 5000))).toBeLessThan(n);
    for (let i = 0; i < n; i += 97) {
      const w = [0, 1, 2, 3].map((k) => v[i * floats + 14 + k]);
      expect(w.reduce((a, b) => a + b)).toBeCloseTo(1, 2);
      for (let k = 0; k < 4; k++) expect(v[i * floats + 10 + k]).toBeLessThan(BONES);
    }
    // In the pose it was built in, nothing may move.
    const m = skinMatrices(bindPose(), bindPose());
    expect(m[0]).toBeCloseTo(1);
    expect(m[3]).toBeCloseTo(0);
  });
});
