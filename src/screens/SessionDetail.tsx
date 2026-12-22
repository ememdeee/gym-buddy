import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import type { SetLog } from "../db/types";
import type { Rir } from "../data/types";
import { go } from "../app/router";
import { longDate, minutes } from "../app/format";
import { Icon } from "../components/Icon";
import { RepStepper, Sheet, WeightStepper } from "../components/ui";
import { DAY_TITLE } from "../data/routines";
import { EXERCISES } from "../data/exercises";
import { fmtKg } from "../coach/progression";
import { deleteSession, refreshSummary } from "../session/actions";
import { SummaryView } from "./Session";

export function SessionDetail({ id }: { id: string }) {
  const data = useLiveQuery(async () => {
    const [s, logs] = await Promise.all([db.sessions.get(id), db.setLogs.where("sessionId").equals(id).toArray()]);
    return { s, logs };
  }, [id]);
  const [edit, setEdit] = useState<SetLog | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  if (!data) return <div className="screen" />;
  const { s, logs } = data;
  if (!s) {
    return (
      <main className="screen">
        <button className="iconbtn" aria-label="Kembali" onClick={() => go("history")}><Icon name="back" /></button>
        <div className="h2">Sesi tidak ditemukan.</div>
      </main>
    );
  }

  if (showSummary && s.summary) {
    return <SummaryView s={s} fromHistory onDone={() => setShowSummary(false)} />;
  }

  // Group sets by exercise, in the order they were done.
  const order: string[] = [];
  const groups = new Map<string, SetLog[]>();
  for (const l of [...logs].sort((a, b) => a.workStartedAt.localeCompare(b.workStartedAt))) {
    if (!groups.has(l.exerciseId)) {
      groups.set(l.exerciseId, []);
      order.push(l.exerciseId);
    }
    groups.get(l.exerciseId)!.push(l);
  }

  return (
    <main className="screen">
      <div className="between">
        <button className="iconbtn" aria-label="Kembali" onClick={() => go("history")}><Icon name="back" /></button>
        <button className="iconbtn" aria-label="Hapus sesi" onClick={() => setConfirmDelete(true)}><Icon name="trash" /></button>
      </div>
      <div>
        <div className="title">{DAY_TITLE[s.dayType]}</div>
        <div className="muted bold small">
          {longDate(new Date(s.startedAt))}
          {s.status === "abandoned" ? " · diakhiri lebih awal" : ""}
          {s.mode === "short" ? " · waktu mepet" : ""}
          {s.deload ? " · minggu ringan" : ""}
        </div>
      </div>
      {s.summary && (
        <div className="row">
          <div className="card grow center"><div className="h2 tabnum">{minutes(s.summary.durationSec)}</div><div className="tiny bold muted">durasi</div></div>
          <div className="card grow center"><div className="h2 tabnum">{fmtKg(s.summary.volumeKg)}</div><div className="tiny bold muted">kg volume</div></div>
          <div className="card grow center"><div className="h2 tabnum">{s.summary.setsDone}/{s.summary.setsPlanned}</div><div className="tiny bold muted">set</div></div>
        </div>
      )}
      {s.summary && (
        <button
          className="btn block white"
          onClick={async () => {
            await refreshSummary(id);
            setShowSummary(true);
          }}
        >
          <Icon name="trophy" size={18} />
          Lihat ringkasan
        </button>
      )}
      {s.notes && <div className="card tip small">{s.notes}</div>}

      {order.length === 0 && <div className="card small muted">Tidak ada set yang tercatat.</div>}
      {order.map((exId) => {
        const ex = EXERCISES[exId];
        return (
          <div className="card" key={exId}>
            <div className="h2" style={{ marginBottom: 6 }}>{ex?.name ?? exId}</div>
            <table className="sets">
              <thead>
                <tr><th>Set</th><th>Beban</th><th>Rep</th><th>Sisa</th><th /></tr>
              </thead>
              <tbody>
                {groups.get(exId)!.map((l) => (
                  <tr key={l.id}>
                    <td>{l.isWarmup ? `P${l.setIndex}` : l.setIndex}</td>
                    <td className="tabnum">{fmtKg(l.weightKg)} kg</td>
                    <td className="tabnum">{l.reps}</td>
                    <td>{l.pain ? "nyeri" : l.rir === "1-2" ? "1–2" : (l.rir ?? "-")}</td>
                    <td style={{ textAlign: "right" }}>
                      <button className="iconbtn" style={{ width: 34, height: 34, background: "#F5F5F3" }} aria-label="Edit set" onClick={() => setEdit(l)}>
                        <Icon name="edit" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      <div className="tiny muted center">P = set pemanasan. Mengubah set langsung memperbarui rekomendasi beban.</div>

      {edit && <EditSet log={edit} onClose={() => setEdit(null)} />}
      {confirmDelete && (
        <Sheet onClose={() => setConfirmDelete(false)}>
          <div className="h2">Hapus sesi ini?</div>
          <div className="small muted">Semua set di sesi ini ikut terhapus dan rekomendasi beban dihitung ulang. Tidak bisa dibatalkan.</div>
          <button
            className="btn block primary"
            onClick={async () => {
              await deleteSession(id);
              go("history", true);
            }}
          >
            Hapus sesi
          </button>
          <button className="btn ghost" onClick={() => setConfirmDelete(false)}>Batal</button>
        </Sheet>
      )}
    </main>
  );
}

function EditSet({ log, onClose }: { log: SetLog; onClose: () => void }) {
  const ex = EXERCISES[log.exerciseId];
  const [kg, setKg] = useState<number | null>(log.weightKg);
  const [reps, setReps] = useState(log.reps);
  const [rir, setRir] = useState<Rir | null>(log.rir);
  const save = async () => {
    await db.setLogs.put({ ...log, weightKg: kg ?? 0, reps, rir });
    await refreshSummary(log.sessionId);
    onClose();
  };
  const remove = async () => {
    await db.setLogs.delete(log.id);
    await refreshSummary(log.sessionId);
    onClose();
  };
  return (
    <Sheet onClose={onClose}>
      <div className="h2">{ex?.name} · set {log.setIndex}</div>
      <WeightStepper value={kg} step={ex?.weightIncrementKg ?? 2.5} unit="kg" onChange={setKg} />
      <RepStepper value={reps} onChange={setReps} />
      {!log.isWarmup && !log.pain && (
        <div className="seg">
          {(["0", "1-2", "3+"] as Rir[]).map((v) => (
            <button key={v} className={rir === v ? "on" : ""} onClick={() => setRir(v)}>
              <span className="big">{v === "1-2" ? "1–2" : v}</span>
            </button>
          ))}
        </div>
      )}
      <button className="btn primary block" disabled={kg == null} onClick={save}>Simpan</button>
      <button className="btn block white" onClick={remove}>Hapus set ini</button>
      <button className="btn ghost" onClick={onClose}>Batal</button>
    </Sheet>
  );
}
