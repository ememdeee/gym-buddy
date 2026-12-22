import { describe, expect, it } from "vitest";
import { LINES, MAX_LINE, createPicker, fill, lineFor, lineId, shortName, type LineContext, type Situation } from "../src/coach/messages";
import { EXERCISES } from "../src/data/exercises";
import { DAY_TITLE } from "../src/data/routines";

const memory = (start: string | null = null) => {
  const m = { v: start, load: () => m.v, save: (x: string) => void (m.v = x) };
  return m;
};
const names = Object.values(EXERCISES).map(shortName);
const longest = names.reduce((a, b) => (b.length > a.length ? b : a));
const full: LineContext = { ex: longest, next: longest, day: "Push Day", kg: "102,5 kg", set: 4, sets: 4, reps: 20, n: 120 };
const all = Object.entries(LINES) as [Situation, readonly string[]][];

describe("message bank", () => {
  it("every line is short, unique in its pool and uses known values", () => {
    for (const [name, pool] of all) {
      expect(new Set(pool.map(lineId)).size, name).toBe(pool.length);
      expect(pool.length, name).toBeGreaterThanOrEqual(4);
      for (const l of pool) {
        const text = fill(l, full);
        expect(text.length, `${name}: ${text}`).toBeLessThanOrEqual(MAX_LINE);
        expect(text, l).not.toMatch(/[{}]|undefined/);
      }
    }
    for (const d of Object.values(DAY_TITLE)) expect(d.length).toBeLessThanOrEqual(10);
  });

  it("gives no training advice", () => {
    for (const [name, pool] of all)
      for (const l of pool) expect(l, name).not.toMatch(/tambah beban|naikkan|turunkan|kurangi|tambah rep|rep lagi|napas|teknik|siku|punggung|sampai gagal/i);
  });

  it("stays serious about pain", () => {
    for (const p of ["painAfter", "doneCare", "endedCare"] as const) for (const l of LINES[p]) expect(l).not.toMatch(/hihi|hehe|haha|!|mochi|boing/i);
  });
});

describe("picker", () => {
  it("says every line once before repeating, and never twice in a row", () => {
    const pick = createPicker(memory());
    const n = LINES.tap.length;
    let prev = "";
    for (let round = 0; round < 5; round++) {
      const seen = new Set<string>();
      for (let i = 0; i < n; i++) {
        const l = pick("tap");
        expect(l).not.toBe(prev);
        prev = l;
        seen.add(l);
      }
      expect(seen.size).toBe(n);
    }
  });

  it("remembers what was said after the app restarts", () => {
    const store = memory();
    const first = createPicker(store);
    const said = Array.from({ length: 10 }, () => first("tap"));
    const second = createPicker(store);
    const rest = Array.from({ length: LINES.tap.length - 10 }, () => second("tap"));
    expect(new Set([...said, ...rest]).size).toBe(LINES.tap.length);
  });

  it("skips lines whose values are unknown", () => {
    const pick = createPicker(memory());
    for (let i = 0; i < 60; i++) expect(pick("setStrong", { set: 2, reps: 10, ex: "Squat" })).not.toMatch(/kg|[{}]/);
    expect(pick("weightUp")).toBe("");
  });

  it("keeps the no-repeat rule when the known values change", () => {
    const pick = createPicker(memory());
    const plain = LINES.setGood.filter((l) => !l.includes("{")).length;
    const a = Array.from({ length: plain }, () => pick("setGood"));
    expect(new Set(a).size).toBe(plain);
    const more = LINES.setGood.length - plain;
    const b = Array.from({ length: more }, () => pick("setGood", full));
    expect(b.some((l) => a.includes(l))).toBe(false);
  });

  it("survives broken or blocked storage", () => {
    for (const bad of ["{oops", "[]", "null", '{"tap":5}']) expect(createPicker(memory(bad))("tap")).toBeTruthy();
    const blocked = { load: () => { throw new Error("no"); }, save: () => { throw new Error("no"); } };
    expect(createPicker(blocked)("tap")).toBeTruthy();
  });

  it("the same moment always gives the same line", () => {
    const a = lineFor("k1", "rest");
    for (let i = 0; i < 50; i++) expect(lineFor("k1", "rest")).toBe(a);
    expect(lineFor("k2", "rest")).not.toBe(a);
  });
});
