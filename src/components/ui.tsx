import { useEffect, useRef, useState, type ReactNode } from "react";
import { fmtKg, roundTo } from "../coach/progression";

export function Sheet({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}

/** Floating message at the top of the screen, wherever the page is scrolled. */
export function Toast({ text, onClose, ms = 4000 }: { text: string; onClose: () => void; ms?: number }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const t = setTimeout(() => close.current(), ms);
    return () => clearTimeout(t);
  }, [text, ms]);
  return (
    <div className="toast auto" role="status" onClick={onClose}>
      <span>{text}</span>
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={`switch ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress" aria-hidden="true">
      <div style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

/** Weight stepper. The value may be null (first time: must be filled in). */
export function WeightStepper({ value, step, onChange, placeholder, unit }: { value: number | null; step: number; onChange: (v: number | null) => void; placeholder?: string; unit: string }) {
  const [text, setText] = useState(value == null ? "" : fmtKg(value));
  useEffect(() => {
    const parsed = parseKg(text);
    if (parsed !== value) setText(value == null ? "" : fmtKg(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const bump = (dir: number) => {
    const base = value ?? 0;
    onChange(Math.max(0, roundTo(base + dir * step, 0.25)));
  };
  return (
    <div className="stepper">
      <button aria-label="Kurangi beban" onClick={() => bump(-1)}>−</button>
      <div className="value">
        <input
          inputMode="decimal"
          value={text}
          placeholder={placeholder ?? "isi beban"}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseKg(e.target.value));
          }}
          aria-label="Beban"
        />
        <div className="unit">{unit}</div>
      </div>
      <button aria-label="Tambah beban" onClick={() => bump(1)}>+</button>
    </div>
  );
}

export function parseKg(s: string): number | null {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export function RepStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="stepper">
      <button aria-label="Kurangi rep" onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <div className="value">
        <div style={{ fontSize: 52, fontWeight: 900, color: "var(--strong)", lineHeight: 1 }} className="tabnum">{value}</div>
        <div className="unit">rep</div>
      </div>
      <button aria-label="Tambah rep" onClick={() => onChange(Math.min(100, value + 1))}>+</button>
    </div>
  );
}

export function TimerRing({ fraction, size = 250, children }: { fraction: number; size?: number; children: ReactNode }) {
  const r = 110;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <div className="ring" style={{ width: size, height: size, fontSize: Math.round(size * 0.24) }}>
      <svg viewBox="0 0 250 250" width={size} height={size} aria-hidden="true">
        <circle cx="125" cy="125" r={r} fill="#fff" stroke="#E8E8E4" strokeWidth="16" />
        <circle cx="125" cy="125" r={r} fill="none" stroke="#FFC233" strokeWidth="16" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} style={{ transition: "stroke-dashoffset .25s linear" }} />
      </svg>
      <div className="inner">{children}</div>
    </div>
  );
}

export function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    const vis = () => setNow(Date.now());
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [intervalMs]);
  return now;
}

export function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
