import { Component, Suspense, lazy, useState, type ReactNode } from "react";
import { Icon } from "../components/Icon";
import { getExercise } from "../data/exercises";

/** The 3D parts load on first use (they are already saved on the phone for offline use). */
const Loop = lazy(() => import("./DemoViews").then((m) => ({ default: m.DemoPreview })));
const Big = lazy(() => import("./DemoViews").then((m) => ({ default: m.DemoSheet })));

/** A broken demo must never take the workout down with it. */
class Safe extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function BigDemo({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  return (
    <Safe fallback={null}>
      <Suspense fallback={null}>
        <Big exerciseId={exerciseId} onClose={onClose} />
      </Suspense>
    </Safe>
  );
}

/** Looping demo for the intro screen. Tap for the big view. */
export function DemoCard({ exerciseId }: { exerciseId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="demo-card" onClick={() => setOpen(true)} aria-label={`Lihat gerakan ${getExercise(exerciseId).name}`}>
        <Safe fallback={<DemoMissing />}>
          <Suspense fallback={<div className="demo-stage" />}>
            <Loop key={exerciseId} exerciseId={exerciseId} paused={open} />
          </Suspense>
        </Safe>
        <span className="demo-zoom"><Icon name="zoom" size={18} /></span>
      </button>
      {open && <BigDemo exerciseId={exerciseId} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Small button that opens the big view on top of a running timer. */
export function DemoButton({ exerciseId }: { exerciseId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn sm white demo-btn" onClick={() => setOpen(true)}>
        <Icon name="video" size={16} />
        Lihat gerakan
      </button>
      {open && <BigDemo exerciseId={exerciseId} onClose={() => setOpen(false)} />}
    </>
  );
}

export function DemoMissing() {
  return <div className="demo-stage demo-none small bold muted">Demo tidak bisa ditampilkan di HP ini. Ikuti tips di bawah ya.</div>;
}
