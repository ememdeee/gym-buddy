import { useMemo, useState } from "react";
import { shortDate } from "../app/format";
import { go } from "../app/router";
import { useAppData } from "../app/useData";
import { computeStates } from "../coach/history";
import { progressByExercise, type ProgressMetric, type ProgressPoint } from "../coach/progress";
import { fmtKg } from "../coach/progression";
import { Buddy } from "../components/Buddy";
import { Icon } from "../components/Icon";
import { ProgressChart, type ChartSeries } from "../components/ProgressChart";
import { EXERCISES } from "../data/exercises";

const RANGES = [
  { days: 91, label: "3 bulan" },
  { days: 365, label: "1 tahun" },
  { days: Infinity, label: "Semua" },
];

const half = (n: number) => fmtKg(Math.round(n * 2) / 2);

export function setText(metric: ProgressMetric, s: { weightKg: number; reps: number }): string {
  if (metric === "reps") return `${s.reps} rep`;
  return `${fmtKg(s.weightKg)} kg${metric === "assisted" ? " bantuan" : ""} × ${s.reps}`;
}

export function ExerciseProgress({ id }: { id: string }) {
  const data = useAppData();
  const [range, setRange] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const view = useMemo(() => {
    if (!data) return null;
    const progress = progressByExercise(data.sessions, data.logs).get(id) ?? null;
    return { progress, state: computeStates(data.sessions, data.logs)[id] ?? null };
  }, [data, id]);

  if (!data || !view) return <div className="screen" />;
  const ex = EXERCISES[id];
  const back = <button className="iconbtn" aria-label="Kembali" onClick={() => go("history/exercises")}><Icon name="back" /></button>;
  if (!ex || !view.progress) {
    return (
      <main className="screen">
        {back}
        <div className="h2">{ex ? `Belum ada catatan ${ex.name}.` : "Latihan tidak ditemukan."}</div>
      </main>
    );
  }

  const { metric, points } = view.progress;
  const age = (p: ProgressPoint) => (Date.now() - new Date(p.date).getTime()) / 86_400_000;
  const oldest = age(points[0]);
  const ranges = RANGES.filter((r, i) => i === RANGES.length - 1 || oldest > r.days);
  // Start with the shortest range that still shows a line.
  const days = range ?? ranges.find((r) => points.filter((p) => age(p) <= r.days).length >= 3)?.days ?? Infinity;
  const shown = points.filter((p) => age(p) <= days);
  const found = shown.findIndex((p) => p.sessionId === picked);
  const sel = found >= 0 ? found : shown.length - 1;
  const point: ProgressPoint | undefined = shown[sel];

  const series: ChartSeries[] =
    metric === "reps"
      ? [{ label: "Rep terbanyak", tone: "main", values: shown.map((p) => p.reps) }]
      : metric === "assisted"
        ? [{ label: "Bantuan (kg)", tone: "main", values: shown.map((p) => p.weightKg) }]
        : [
            { label: "Perkiraan 1RM (kg)", tone: "main", values: shown.map((p) => p.e1rmKg) },
            { label: "Beban (kg)", tone: "sub", values: shown.map((p) => p.weightKg) },
          ];
  const record = points.filter((p) => p.isRecord).pop();
  const hasPain = shown.some((p) => p.hadPain);

  return (
    <main className="screen">
      <div className="row">
        {back}
        <div className="title grow" style={{ fontSize: 21 }}>{ex.name}</div>
      </div>

      <div className="card col">
        {ranges.length > 1 && (
          <div className="chips">
            {ranges.map((r) => (
              <button key={r.label} className={`chip ${r.days === days ? "on" : ""}`} aria-pressed={r.days === days} onClick={() => setRange(r.days)}>{r.label}</button>
            ))}
          </div>
        )}
        {point ? (
          <>
            <div className="between" aria-live="polite" style={{ alignItems: "flex-start" }}>
              <div>
                <div className="h2 tabnum">{point.best ? setText(metric, point.best) : `${setText(metric, point)} (nyeri)`}</div>
                <div className="small muted">
                  {shortDate(new Date(point.date))} {new Date(point.date).getFullYear()}
                  {point.e1rmKg ? ` · 1RM sekitar ${half(point.e1rmKg)} kg` : ""}
                </div>
              </div>
              <div className="col" style={{ gap: 4, alignItems: "flex-end" }}>
                {point.isRecord && <span className="pill yellow">Rekor</span>}
                {point.hadPain && <span className="pill grey">Ada nyeri</span>}
              </div>
            </div>
            <ProgressChart
              dates={shown.map((p) => p.date)}
              series={series}
              records={shown.map((p) => p.isRecord)}
              pains={shown.map((p) => p.hadPain)}
              inverted={metric === "assisted"}
              selected={sel}
              onSelect={(i) => setPicked(shown[i].sessionId)}
              label={`Grafik ${ex.name}, ${shown.length} sesi`}
            />
            <div className="legend">
              {series.map((s) => (
                <span key={s.label}><i className={`key ${s.tone}`} />{s.label}</span>
              ))}
              {shown.some((p) => p.isRecord) && <span><i className="key record" />Rekor</span>}
              {hasPain && <span><b aria-hidden="true">×</b>Ada nyeri</span>}
            </div>
          </>
        ) : (
          <div className="small muted">Tidak ada sesi di rentang ini.</div>
        )}
        {metric === "assisted" && <div className="small muted">Garis naik artinya bantuan makin sedikit, jadi kamu makin kuat.</div>}
        {hasPain && <div className="small muted">Set yang nyeri tidak dihitung sebagai rekor.</div>}
      </div>

      {points.length < 3 && (
        <div className="card tip row">
          <Buddy mood="wave" size={56} />
          <div className="small strong bold grow">
            {points.length === 1 ? "Baru satu sesi. Garisnya muncul setelah sesi kedua." : "Baru dua sesi, jadi arahnya belum bisa dipastikan. Lanjut dulu ya."}
          </div>
        </div>
      )}

      <div className="card list">
        <Fact label="Rekor terakhir" value={record?.best ? `${setText(metric, record.best)} · ${shortDate(new Date(record.date))}` : "Belum ada"} />
        {view.state && metric !== "reps" && <Fact label={metric === "assisted" ? "Bantuan sesi depan" : "Beban sesi depan"} value={`${fmtKg(view.state.nextWeightKg)} kg`} />}
        <Fact label="Jumlah sesi" value={String(points.length)} />
      </div>
      {metric === "weight" && <div className="tiny muted center">1RM = perkiraan beban terberat untuk 1 rep, dihitung dari set terbaikmu. Tidak perlu dites.</div>}

      <div className="h2">Per sesi</div>
      <div className="card list">
        {[...shown].reverse().slice(0, 12).map((p) => (
          <button key={p.sessionId} className="item plain" onClick={() => go(`history/${p.sessionId}`)}>
            <div className="grow">
              <div className="bold strong tabnum">{setText(metric, p.best ?? p)}</div>
              <div className="small muted">{shortDate(new Date(p.date))}{p.hadPain ? " · ada nyeri" : ""}</div>
            </div>
            {p.isRecord && <span className="pill yellow">Rekor</span>}
            <Icon name="chev" size={18} stroke="#5E5E66" />
          </button>
        ))}
      </div>
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="item">
      <div className="grow small bold muted">{label}</div>
      <div className="bold strong tabnum">{value}</div>
    </div>
  );
}
