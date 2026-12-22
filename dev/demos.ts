// Contact sheet for checking demos while drawing them (dev server only, not in the build).
// ?ids=a,b  ?n=6 frames  ?s=300 size  ?yaw=..&pitch=..  ?live=1  ?t=0.5 one moment  ?h= view height ?y= target height
import { EXERCISES } from "../src/data/exercises";
import { DEMOS } from "../src/demos/defs";
import { loopPosition } from "../src/demos/poses";
import { getRenderer } from "../src/demos/renderer";
import { solve } from "../src/demos/skeleton";

const q = new URLSearchParams(location.search);
const ids = q.get("ids")?.split(",") ?? Object.keys(DEMOS);
const n = Number(q.get("n") ?? 5), size = Number(q.get("s") ?? 300), live = q.has("live");
const g = document.getElementById("g")!;
const r = await getRenderer();
const dpr = Number(q.get("dpr") ?? 2);
const draw = (id: string, t: number, c: HTMLCanvasElement) => {
  const d = DEMOS[id], ex = EXERCISES[id], { pose, parts } = d.at(t);
  const view = { ...d.view, yaw: Number(q.get("yaw") ?? d.view.yaw), pitch: Number(q.get("pitch") ?? d.view.pitch), height: Number(q.get("h") ?? d.view.height), target: [Number(q.get("x") ?? d.view.target[0]), Number(q.get("y") ?? d.view.target[1]), Number(q.get("z") ?? d.view.target[2])] as [number, number, number] };
  r.draw({ pose: solve(pose), parts: q.has("bare") ? [] : parts, primary: q.has("nomus") ? [] : ex.primaryMuscles, secondary: q.has("nomus") ? [] : ex.secondaryMuscles, view }, c.width, c.height);
  const x = c.getContext("2d")!;
  x.clearRect(0, 0, c.width, c.height);
  x.drawImage(r.canvas, 0, 0);
};
for (const id of ids) {
  const list = live ? [0] : q.has("t") ? q.get("t")!.split(",").map(Number) : Array.from({ length: n }, (_, i) => i / (n - 1));
  for (const t of list) {
    const f = document.createElement("figure"), c = document.createElement("canvas"), cap = document.createElement("figcaption");
    c.width = c.height = size * dpr;
    c.style.width = c.style.height = `${size}px`;
    const s = solve(DEMOS[id].at(t).pose).left;
    cap.textContent = live ? id : `${id} ${t.toFixed(2)} · siku ${s.elbowBend.toFixed(0)}° lutut ${s.kneeBend.toFixed(0)}° putar ${s.forearmTwist.toFixed(0)}° perg ${s.wristBend.toFixed(0)}° miss ${(s.armMiss * 1000).toFixed(0)}/${(s.legMiss * 1000).toFixed(0)}`;
    f.append(c, cap);
    g.append(f);
    if (live) {
      const loop = (ms: number) => { draw(id, loopPosition(ms / 1000, DEMOS[id].tempo), c); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    } else draw(id, t, c);
  }
}
document.title = "ready";
