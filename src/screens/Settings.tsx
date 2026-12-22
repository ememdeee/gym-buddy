import { useRef, useState } from "react";
import { useAppData } from "../app/useData";
import { daysAgo, longDate } from "../app/format";
import { Buddy } from "../components/Buddy";
import { SaysText, useChatter } from "../mascot/BuddySays";
import { lineFor } from "../coach/messages";
import { Icon } from "../components/Icon";
import { Sheet, Switch, Toast } from "../components/ui";
import { saveSettings } from "../db/db";
import type { Settings } from "../db/types";
import { configureSound, previewPack } from "../platform/audio";
import { SOUND_PACKS, toSoundPack } from "../platform/sounds";
import { APP_VERSION, applyBackup, backupFileName, buildBackup, deleteAllData, markBackedUp, parseBackup, shareOrDownload, type ParsedBackup } from "../db/backup";
import { clearCopyBeforeImport, keepCopyBeforeImport, readCopyBeforeImport, undoImport } from "../db/undoImport";
import { getExercise } from "../data/exercises";
import { ROUTINES } from "../data/routines";
import { wakeLockSupported } from "../platform/wakeLock";
import { isStandalone } from "../platform/install";
import type { AppUpdate } from "../platform/updates";

const ROUTINE_IDS = new Set(Object.values(ROUTINES).flatMap((r) => r.items.map((i) => i.exerciseId)));

export function SettingsScreen({ update }: { update: AppUpdate }) {
  const data = useAppData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const [importMode, setImportMode] = useState<"replace" | "merge">("replace");
  const [importErr, setImportErr] = useState<string | null>(null);
  const [oldData, setOldData] = useState(readCopyBeforeImport);
  const [undoOpen, setUndoOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [checking, setChecking] = useState(false);

  const [opened] = useState(() => Date.now());
  const [backups, setBackups] = useState(0);
  const { text: buddyText, play } = useChatter(backups ? lineFor(`backup-${opened}-${backups}`, "backupDone") : lineFor(`settings-${opened}`, "settings"));

  if (!data) return <div className="screen" />;
  const st = data.settings;
  const pack = toSoundPack(st.soundPack);
  const set = (patch: Partial<Settings>) => void saveSettings(patch);

  const doExport = async () => {
    const text = JSON.stringify(await buildBackup(), null, 1);
    const res = await shareOrDownload(backupFileName(), text);
    if (res !== "cancelled") {
      await markBackedUp();
      setBackups((n) => n + 1);
      setMsg(res === "shared" ? "Backup dibuat. Pastikan disimpan ke Files atau iCloud Drive." : "File backup sudah diunduh.");
    }
  };

  const onFile = async (f: File | undefined) => {
    setImportErr(null);
    if (!f) return;
    try {
      setPending(parseBackup(await f.text()));
      setImportMode("replace");
    } catch (e) {
      setImportErr((e as Error).message);
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const doImport = async () => {
    if (!pending) return;
    if (importMode === "replace" && data.sessions.length > 0) {
      // Safety copy of the current data before replacing it. Kept in the app, so no
      // Share Sheet pops up; a file is only the fallback when there is no room.
      if (!(await keepCopyBeforeImport())) {
        const text = JSON.stringify(await buildBackup(), null, 1);
        await shareOrDownload(backupFileName().replace("backup", "sebelum-import"), text);
        clearCopyBeforeImport(); // an older copy would restore the wrong data
      }
      setOldData(readCopyBeforeImport());
    }
    await applyBackup(pending.backup, importMode);
    setPending(null);
    setMsg("Import selesai. Datamu sudah kembali.");
  };

  const doUndo = async () => {
    const ok = await undoImport();
    setOldData(readCopyBeforeImport());
    setUndoOpen(false);
    setMsg(ok ? "Data sebelum import sudah kembali." : "Belum bisa dikembalikan. Datamu sekarang tidak berubah.");
  };

  const swaps = Object.entries(st.exerciseSwaps).filter(([from, to]) => from !== to && ROUTINE_IDS.has(from));

  return (
    <main className="screen">
      <div className="between">
        <div className="grow col" style={{ gap: 4 }}>
          <div className="title">Pengaturan</div>
          <SaysText text={buddyText} />
        </div>
        <Buddy mood={checking ? "thinking" : backups ? "proud" : "idle"} size={72} react={backups ? "boing" : undefined} reactKey={backups || undefined} onPlay={play} />
      </div>
      {msg && <Toast text={msg} onClose={() => setMsg(null)} />}

      <section className="card">
        <div className="h2">Data</div>
        <div className="small muted" style={{ marginTop: 4 }}>
          Backup terakhir: {st.lastBackupAt ? `${daysAgo(st.lastBackupAt, new Date())} (${longDate(new Date(st.lastBackupAt))})` : "belum pernah"}
        </div>
        <div className="col" style={{ marginTop: 12 }}>
          <button className="btn block yellow" onClick={doExport}><Icon name="share" size={20} />Export backup</button>
          <button className="btn block white" onClick={() => fileRef.current?.click()}><Icon name="upload" size={20} />Import dari file</button>
          <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: "none" }} onChange={(e) => void onFile(e.target.files?.[0])} />
          {oldData && <button className="btn ghost" onClick={() => setUndoOpen(true)}>Kembalikan data sebelum import</button>}
          {importErr && <div className="small bold" style={{ color: "#B42318" }}>{importErr}</div>}
        </div>
        <div className="tiny muted" style={{ marginTop: 10 }}>
          Semua data hanya ada di HP ini. Kalau ikon app dihapus dari Home Screen, datanya ikut hilang, jadi export rutin ya.
        </div>
      </section>

      <section className="card">
        <div className="h2">Timer</div>
        <div className="subhead">Timer saat set</div>
        <div className="small muted">{st.workTimerMode === "countUp" ? "Stopwatch hitung naik, tekan Selesai kapan saja." : `Hitung mundur ${st.workTimerSec} detik.`}</div>
        <div className="optgrid two">
          <button className={`chip ${st.workTimerMode === "countUp" ? "on" : ""}`} onClick={() => set({ workTimerMode: "countUp" })}>Stopwatch</button>
          {[45, 60, 90].map((sec) => (
            <button key={sec} className={`chip ${st.workTimerMode === "countdown" && st.workTimerSec === sec ? "on" : ""}`} onClick={() => set({ workTimerMode: "countdown", workTimerSec: sec })}>
              Mundur {sec} dtk
            </button>
          ))}
        </div>
        <div className="subhead" style={{ marginTop: 18 }}>Lama istirahat</div>
        <div className="small muted">{st.restMultiplier < 1 ? "25% lebih pendek dari resep." : st.restMultiplier > 1 ? "25% lebih panjang dari resep." : "Sesuai resep tiap latihan."}</div>
        <div className="optgrid three">
          {[[0.75, "Pendek"], [1, "Normal"], [1.25, "Panjang"]].map(([v, l]) => (
            <button key={String(v)} className={`chip ${st.restMultiplier === v ? "on" : ""}`} onClick={() => set({ restMultiplier: v as number })}>{l}</button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="h2">Suara dan layar</div>
        <div className="setting">
          <div><div className="bold strong">Suara</div><div className="small muted">Timer, set tersimpan, rekor, dan Buddy. Musikmu tetap jalan, dan ikut diam kalau iPhone dalam mode silent. Bisa juga dimatikan dari layar latihan.</div></div>
          <Switch on={st.soundOn} onChange={(v) => set({ soundOn: v })} label="Suara" />
        </div>
        {st.soundOn && (
          <div style={{ padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
            <div className="bold strong">Paket suara</div>
            <div className="small muted">{SOUND_PACKS.find((p) => p.id === pack)!.about} Ketuk untuk mendengar.</div>
            <div className="optgrid two">
              {SOUND_PACKS.map((p) => (
                <button
                  key={p.id}
                  className={`chip ${pack === p.id ? "on" : ""}`}
                  aria-pressed={pack === p.id}
                  onClick={() => {
                    configureSound({ ...st, soundPack: p.id });
                    previewPack(p.id);
                    set({ soundPack: p.id });
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="setting">
          <div>
            <div className="bold strong">Bunyi walau mode silent</div>
            <div className="small muted">Musik di HP akan berhenti tiap ada suara latihan. Matikan supaya musik tetap jalan.</div>
          </div>
          <Switch on={st.beepOverMusic} onChange={(v) => set({ beepOverMusic: v })} label="Bunyi walau silent" />
        </div>
        <div className="setting">
          <div>
            <div className="bold strong">Layar tetap menyala saat latihan</div>
            <div className="small muted">{wakeLockSupported() ? "Supaya timer tetap terlihat" : "Tidak didukung di sini. Set Auto-Lock ke Never selama latihan."}</div>
          </div>
          <Switch on={st.keepScreenOn} onChange={(v) => set({ keepScreenOn: v })} label="Layar tetap menyala" />
        </div>
      </section>

      <section className="card">
        <div className="h2">Pengganti latihan</div>
        {swaps.length === 0 ? (
          <div className="small muted" style={{ marginTop: 4 }}>Belum ada. Pakai tombol Ganti di layar latihan, lalu centang "Jadikan default".</div>
        ) : (
          swaps.map(([from, to]) => (
            <div className="setting" key={from}>
              <div className="small"><b>{getExercise(to).name}</b> menggantikan {getExercise(from).name}</div>
              <button
                className="btn sm white"
                onClick={() => {
                  const next = { ...st.exerciseSwaps };
                  delete next[from];
                  set({ exerciseSwaps: next });
                }}
              >
                Kembalikan
              </button>
            </div>
          ))
        )}
      </section>

      <section className="card">
        <div className="h2">Tentang</div>
        <div className="small muted" style={{ marginTop: 4 }}>
          Gym Buddy versi {APP_VERSION}. {isStandalone() ? "Terpasang di Home Screen." : "Belum dipasang: buka di Safari, Share, lalu Add to Home Screen."}
        </div>
        {update.ready ? (
          <>
            <div className="bold strong" style={{ marginTop: 12 }}>Versi baru sudah siap.</div>
            <button className="btn block yellow" style={{ marginTop: 8 }} onClick={update.applyUpdate}>Update sekarang</button>
          </>
        ) : (
          <button
            className="btn block white"
            style={{ marginTop: 12 }}
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              const r = await update.check();
              setChecking(false);
              // Found: the notice comes back and this button becomes "Update sekarang".
              if (r === "found") return;
              setMsg(
                r === "none"
                  ? `Sudah versi terbaru (${APP_VERSION}).`
                  : r === "downloading"
                    ? "Versi baru lagi diunduh. Tombol Update muncul kalau sudah siap."
                    : r === "offline"
                      ? "Tidak ada internet. Coba lagi nanti."
                      : "Cek update hanya jalan di app yang dibuka dari link Gym Buddy.",
              );
            }}
          >
            {checking ? "Mengecek..." : "Cek update"}
          </button>
        )}
        <div className="tiny muted" style={{ marginTop: 8 }}>Update hanya mengganti tampilan dan fitur app. Data latihanmu tetap tersimpan.</div>
        <button className="btn block danger" style={{ marginTop: 12 }} onClick={() => setDeleteOpen(true)}>
          <Icon name="trash" size={18} />
          Hapus semua data
        </button>
      </section>

      {pending && (
        <Sheet onClose={() => setPending(null)}>
          <div className="h2">Import backup</div>
          <div className="small">
            File ini berisi <b>{pending.sessions} sesi</b> dan <b>{pending.sets} set</b>
            {pending.from && pending.to ? `, dari ${longDate(new Date(pending.from))} sampai ${longDate(new Date(pending.to))}` : ""}.
          </div>
          <div className="chips">
            <button className={`chip ${importMode === "replace" ? "on" : ""}`} onClick={() => setImportMode("replace")}>Ganti semua data</button>
            <button className={`chip ${importMode === "merge" ? "on" : ""}`} onClick={() => setImportMode("merge")}>Gabungkan</button>
          </div>
          <div className="small muted">
            {importMode === "replace"
              ? data.sessions.length > 0
                ? "Data di HP ini diganti. Data lama aku simpan dulu di app, jadi masih bisa dikembalikan dari Pengaturan."
                : "Cocok untuk pindah HP."
              : "Sesi yang sama tidak akan digandakan."}
          </div>
          <button className="btn primary block" onClick={doImport}>Import</button>
          <button className="btn ghost" onClick={() => setPending(null)}>Batal</button>
        </Sheet>
      )}

      {undoOpen && oldData && (
        <Sheet onClose={() => setUndoOpen(false)}>
          <div className="h2">Kembalikan data sebelum import?</div>
          <div className="small">
            Data lama berisi <b>{oldData.sessions} sesi</b> dan <b>{oldData.sets} set</b>. Data yang sekarang, termasuk latihan setelah import, akan diganti.
          </div>
          <div className="small muted">Berubah pikiran? Tombol yang sama bisa menukarnya kembali.</div>
          <button className="btn primary block" onClick={doUndo}>Kembalikan</button>
          <button className="btn ghost" onClick={() => setUndoOpen(false)}>Batal</button>
        </Sheet>
      )}

      {deleteOpen && (
        <Sheet onClose={() => setDeleteOpen(false)}>
          <div className="h2">Hapus semua data?</div>
          <div className="small muted">Semua sesi, set, dan pengaturan di HP ini dihapus. Tidak bisa dibatalkan. Ketik HAPUS untuk lanjut.</div>
          <input className="field" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="HAPUS" autoCapitalize="characters" />
          <button
            className="btn primary block"
            disabled={deleteText.trim().toUpperCase() !== "HAPUS"}
            onClick={async () => {
              await deleteAllData();
              clearCopyBeforeImport();
              setOldData(null);
              setDeleteOpen(false);
              setDeleteText("");
              setMsg("Semua data sudah dihapus.");
            }}
          >
            Hapus semua
          </button>
          <button className="btn ghost" onClick={() => setDeleteOpen(false)}>Batal</button>
        </Sheet>
      )}
    </main>
  );
}
