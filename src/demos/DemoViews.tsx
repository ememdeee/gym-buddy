import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/ui";
import { getExercise } from "../data/exercises";
import { MUSCLE_LABEL } from "../data/muscles";
import { DEMOS } from "./defs";
import { DemoMissing } from "./index";
import { loopPosition } from "./poses";
import { getRenderer, type DemoRenderer } from "./renderer";
import { solve } from "./skeleton";

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

interface CanvasProps {
  exerciseId: string;
  /** Fixed moment (0 = start, 1 = end); leave out to play the loop. */
  still?: number;
  paused?: boolean;
  speed?: number;
  /** Let the user turn the figure by dragging. */
  turnable?: boolean;
  className?: string;
}

function DemoCanvas({ exerciseId, still, paused = false, speed = 1, turnable = false, className = "" }: CanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const live = useRef({ still, paused, speed, turn: 0, clock: 0, dirty: true });
  Object.assign(live.current, { still, paused, speed, dirty: true });

  useEffect(() => {
    const canvas = ref.current;
    const demo = DEMOS[exerciseId];
    if (!canvas || !demo) {
      setFailed(true);
      return;
    }
    const ex = getExercise(exerciseId);
    const L = live.current;
    let renderer: DemoRenderer | null = null;
    let raf = 0, last = 0, alive = true, visible = true;

    const paint = (r: DemoRenderer) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return false;
      const { pose, parts } = demo.at(L.still ?? loopPosition(L.clock, demo.tempo));
      r.draw({ pose: solve(pose), parts, primary: ex.primaryMuscles, secondary: ex.secondaryMuscles, view: { ...demo.view, yaw: demo.view.yaw + L.turn } }, w, h);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const c = canvas.getContext("2d");
      c?.clearRect(0, 0, w, h);
      c?.drawImage(r.canvas, 0, 0);
      return true;
    };
    const frame = (ms: number) => {
      raf = 0;
      if (!alive || !visible || !renderer) return;
      if (renderer.lost) {
        void start();
        return;
      }
      const playing = !L.paused && L.still === undefined;
      if (playing) L.clock += Math.min(0.1, last ? (ms - last) / 1000 : 0) * L.speed;
      last = ms;
      if ((playing || L.dirty) && paint(renderer)) L.dirty = false;
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      last = 0;
      L.dirty = true;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const start = async () => {
      try {
        renderer = await getRenderer();
        if (alive) wake();
      } catch {
        if (alive) setFailed(true);
      }
    };
    // Scrolled out of view: no drawing at all. (Browsers already stop it when the app is hidden.)
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) wake();
    });
    io?.observe(canvas);
    void start();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [exerciseId]);

  const drag = useRef<number | null>(null);
  if (failed) return <DemoMissing />;
  return (
    <canvas
      ref={ref}
      className={`demo-stage ${className}`}
      style={turnable ? { touchAction: "pan-y" } : undefined}
      onPointerDown={turnable ? (e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId); } : undefined}
      onPointerMove={turnable ? (e) => {
        if (drag.current == null) return;
        live.current.turn -= (e.clientX - drag.current) * 0.6;
        live.current.dirty = true;
        drag.current = e.clientX;
      } : undefined}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    />
  );
}

/** Start and end position next to each other. */
function Positions({ exerciseId, picked, onPick }: { exerciseId: string; picked?: number; onPick?: (t: number) => void }) {
  const labels = DEMOS[exerciseId]?.labels ?? ["Awal", "Akhir"];
  return (
    <div className="demo-pair">
      {[0, 1].map((t) => {
        const inner = (
          <>
            <DemoCanvas exerciseId={exerciseId} still={t} />
            <span className="tiny bold strong">{t + 1}. {labels[t]}</span>
          </>
        );
        return onPick ? (
          <button key={t} className={picked === t ? "on" : ""} aria-pressed={picked === t} onClick={() => onPick(t)}>{inner}</button>
        ) : (
          <div key={t}>{inner}</div>
        );
      })}
    </div>
  );
}

export function DemoPreview({ exerciseId, paused }: { exerciseId: string; paused: boolean }) {
  if (reducedMotion()) return <Positions exerciseId={exerciseId} />;
  return <DemoCanvas exerciseId={exerciseId} paused={paused} />;
}

export function DemoSheet({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  const ex = getExercise(exerciseId);
  const [playing, setPlaying] = useState(!reducedMotion());
  const [slow, setSlow] = useState(false);
  const [still, setStill] = useState<number | undefined>(reducedMotion() ? 0 : undefined);
  const names = (m: typeof ex.primaryMuscles) => m.map((x) => MUSCLE_LABEL[x]).join(", ");
  return (
    <Sheet onClose={onClose}>
      <div className="between">
        <div className="h2">{ex.name}</div>
        <button className="iconbtn" aria-label="Tutup" onClick={onClose}><Icon name="x" /></button>
      </div>
      <div className="demo-big">
        <DemoCanvas exerciseId={exerciseId} still={still} paused={!playing} speed={slow ? 0.4 : 1} turnable />
        <span className="tiny bold muted">Geser gambar untuk memutar</span>
      </div>
      <div className="row">
        <button
          className="btn sm white grow"
          onClick={() => {
            setPlaying(still !== undefined || !playing);
            setStill(undefined);
          }}
        >
          <Icon name={playing && still === undefined ? "pause" : "play"} size={16} />
          {playing && still === undefined ? "Jeda" : "Putar"}
        </button>
        <button className={`btn sm grow ${slow ? "demo-slow" : "white"}`} aria-pressed={slow} onClick={() => setSlow(!slow)}>
          <Icon name="timer" size={16} />
          Pelan
        </button>
      </div>
      <Positions exerciseId={exerciseId} picked={still} onPick={setStill} />
      <div className="col small" style={{ gap: 6 }}>
        <div className="row"><span className="demo-dot" /> <span><b>Otot utama:</b> {names(ex.primaryMuscles)}</span></div>
        {ex.secondaryMuscles.length > 0 && <div className="row"><span className="demo-dot soft" /> <span><b>Ikut membantu:</b> {names(ex.secondaryMuscles)}</span></div>}
      </div>
      <div className="col" style={{ gap: 8 }}>
        {ex.cues.map((c) => (
          <div className="row small" key={c} style={{ alignItems: "flex-start" }}>
            <span className="pill grey" style={{ padding: "2px 7px" }}>✓</span>
            <span>{c}</span>
          </div>
        ))}
        {ex.commonMistakes.map((c) => (
          <div className="row small" key={c} style={{ alignItems: "flex-start" }}>
            <span className="pill dark" style={{ padding: "2px 7px" }}>✕</span>
            <span>Jangan: {c.charAt(0).toLowerCase() + c.slice(1)}</span>
          </div>
        ))}
      </div>
      <button className="btn block" onClick={onClose}>Tutup</button>
    </Sheet>
  );
}
