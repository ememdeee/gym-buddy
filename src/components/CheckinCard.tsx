import { useState } from "react";
import { shortDate } from "../app/format";
import { fmtKg } from "../coach/progression";
import { checkinId, saveCheckin, saveSettings } from "../db/db";
import type { BodyCheckin, Protein, Sleep } from "../db/types";
import { ProgressChart } from "./ProgressChart";
import { parseKg } from "./ui";

const SLEEP: { v: Sleep; label: string }[] = [
  { v: "<6", label: "< 6 jam" },
  { v: "6-7", label: "6–7 jam" },
  { v: "7-8", label: "7–8 jam" },
  { v: "8+", label: "8+ jam" },
];
const PROTEIN: { v: Protein; label: string }[] = [
  { v: "most", label: "Hampir tiap hari" },
  { v: "some", label: "Kadang" },
  { v: "rarely", label: "Jarang" },
];
const MIN_KG = 30;
const MAX_KG = 300;

/** Weight, sleep and protein for one week. Nothing is required. */
export function CheckinCard({ week, checkins, skipped }: { week: string; checkins: BodyCheckin[]; skipped: boolean }) {
  const saved = checkins.find((c) => c.id === checkinId(week)) ?? null;
  const [editing, setEditing] = useState(false);
  const weights = checkins.filter((c) => c.bodyweightKg != null);

  if (!saved && skipped && !editing) {
    return <button className="btn ghost" onClick={() => setEditing(true)}>Isi check-in singkat</button>;
  }
  if (saved && !editing) {
    const facts = [
      saved.bodyweightKg != null && `${fmtKg(saved.bodyweightKg)} kg`,
      saved.sleep && `tidur ${SLEEP.find((s) => s.v === saved.sleep)?.label}`,
      saved.protein && `protein ${PROTEIN.find((p) => p.v === saved.protein)?.label.toLowerCase()}`,
    ].filter(Boolean);
    return (
      <div className="card col">
        <div className="between">
          <div className="h2">Check-in</div>
          <button className="linkbtn" onClick={() => setEditing(true)}>Ubah</button>
        </div>
        <div className="small bold strong">{facts.join(" · ")}</div>
        {weights.length > 1 && <WeightChart rows={weights} />}
      </div>
    );
  }
  return <CheckinForm week={week} saved={saved} last={weights[weights.length - 1]?.bodyweightKg ?? null} onDone={() => setEditing(false)} />;
}

function CheckinForm({ week, saved, last, onDone }: { week: string; saved: BodyCheckin | null; last: number | null; onDone: () => void }) {
  const [text, setText] = useState(saved?.bodyweightKg != null ? fmtKg(saved.bodyweightKg) : "");
  const [sleep, setSleep] = useState<Sleep | null>(saved?.sleep ?? null);
  const [protein, setProtein] = useState<Protein | null>(saved?.protein ?? null);

  const kg = parseKg(text);
  const bad = text.trim() !== "" && (kg == null || kg < MIN_KG || kg > MAX_KG);
  const known = !bad && kg != null ? kg : last;
  const empty = text.trim() === "" && !sleep && !protein;

  return (
    <div className="card col">
      <div className="between">
        <div className="h2">Check-in singkat</div>
        <button
          className="linkbtn"
          onClick={async () => {
            if (!saved) await saveSettings({ checkinSkippedWeek: week });
            onDone();
          }}
        >
          {saved ? "Batal" : "Lewati"}
        </button>
      </div>
      <div className="small muted">Isi yang kamu mau saja, sisanya boleh kosong.</div>

      <label className="label" htmlFor="checkin-kg">Berat badan (kg)</label>
      <input id="checkin-kg" className="field" inputMode="decimal" value={text} placeholder={last != null ? `terakhir ${fmtKg(last)}` : "boleh kosong"} aria-invalid={bad} onChange={(e) => setText(e.target.value)} />
      {bad && <div className="small bold strong" role="alert">Cek lagi angkanya, isi antara {MIN_KG} dan {MAX_KG} kg.</div>}

      <div className="label">Rata-rata tidur seminggu terakhir</div>
      <Choices options={SLEEP} value={sleep} onChange={setSleep} columns="two" />

      <div className="label">Protein cukup?{known != null ? ` Targetmu sekitar ${Math.round(known * 1.6)} g per hari.` : ""}</div>
      <Choices options={PROTEIN} value={protein} onChange={setProtein} columns="three" />

      <button
        className="btn block"
        disabled={bad || (empty && !saved)}
        onClick={async () => {
          await saveCheckin(week, { bodyweightKg: kg, sleep, protein });
          onDone();
        }}
      >
        Simpan
      </button>
    </div>
  );
}

function Choices<T extends string>({ options, value, onChange, columns }: { options: { v: T; label: string }[]; value: T | null; onChange: (v: T | null) => void; columns: "two" | "three" }) {
  return (
    <div className={`optgrid ${columns}`} style={{ marginTop: 0 }}>
      {options.map((o) => (
        // A second tap clears the answer again.
        <button key={o.v} className={`chip ${value === o.v ? "on" : ""}`} aria-pressed={value === o.v} onClick={() => onChange(value === o.v ? null : o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

function WeightChart({ rows }: { rows: BodyCheckin[] }) {
  const [sel, setSel] = useState(rows.length - 1);
  const row = rows[Math.min(sel, rows.length - 1)];
  return (
    <div className="col" style={{ gap: 4 }}>
      <div className="small muted">Berat badan · {shortDate(new Date(row.date))}: <b className="strong">{fmtKg(row.bodyweightKg!)} kg</b></div>
      <ProgressChart dates={rows.map((r) => r.date)} series={[{ label: "Berat badan", tone: "main", values: rows.map((r) => r.bodyweightKg ?? null) }]} selected={sel} onSelect={setSel} label="Grafik berat badan" />
    </div>
  );
}
