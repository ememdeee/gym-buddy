import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db, getSettings, saveSettings } from "../db/db";
import type { Session, SetLog, Settings } from "../db/types";
import type { Rir } from "../data/types";
import { getExercise } from "../data/exercises";
import { DAY_TITLE } from "../data/routines";
import { MUSCLE_LABEL } from "../data/muscles";
import { go } from "../app/router";
import { longDate } from "../app/format";
import { Buddy, type BuddyReaction } from "../components/Buddy";
import { BuddySays } from "../mascot/BuddySays";
import { judgeSet, sessionBuddy, slotOf, weightKind, type BuddyState, type Moment, type PlanChange } from "../mascot/sessionBuddy";
import { lineFor } from "../coach/messages";
import { Icon } from "../components/Icon";
import { Progress, RepStepper, Sheet, TimerRing, WeightStepper, fmtClock, useNow } from "../components/ui";
import { computeStates } from "../coach/history";
import type { StateMap } from "../coach/plan";
import { fmtKg } from "../coach/progression";
import { repHint, weightHint, weightLabel } from "../coach/plan";
import { finishSession, loadAll } from "../session/actions";
import * as E from "../session/engine";
import { ding, setSoundEnabled, tick, unlockAudio } from "../platform/audio";
import { keepScreenOn } from "../platform/wakeLock";

export function SessionScreen({ id }: { id: string }) {
  const [s, setS] = useState<Session | null | undefined>(undefined);
  const [states, setStates] = useState<StateMap>({});
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sheet, setSheet] = useState<null | "menu" | "end" | "pain" | "swap">(null);
  const busy = useRef(false);
  const unlocked = useRef(false);
  const now = useNow(250);

  // What Buddy reacts to (see mascot/sessionBuddy.ts).
  const [mine, setMine] = useState<SetLog[]>([]);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [planChange, setPlanChange] = useState<PlanChange | null>(null);
  const [bump, setBump] = useState<{ n: number; at: number; react: BuddyReaction }>({ n: 0, at: 0, react: "nod" });
  const sayTimer = useRef(0);
  useEffect(() => () => clearTimeout(sayTimer.current), []);
  const light = !!s?.deload; // no record cheers in a deload week, same as the summary
  const last = useMemo(() => {
    const work = mine.filter((l) => !l.isWarmup).sort((a, b) => a.workEndedAt.localeCompare(b.workEndedAt));
    const log = work.pop();
    return log ? { log, result: judgeSet(log, work, light ? 0 : states[log.exerciseId]?.bestE1rmKg) } : null;
  }, [mine, states, light]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [row, st, all] = await Promise.all([db.sessions.get(id), getSettings(), loadAll()]);
      if (!alive) return;
      setSettings(st);
      setSoundEnabled(st.soundOn);
      setStates(computeStates(all.sessions, all.logs, id));
      setMine(all.logs.filter((l) => l.sessionId === id));
      setS(row ?? null);
      if (row?.status === "in_progress" && st.keepScreenOn) void keepScreenOn(true);
    })();
    return () => {
      alive = false;
      void keepScreenOn(false);
    };
  }, [id]);

  const commit = useCallback(async (next: Session, log?: SetLog | null, done?: boolean) => {
    setS(next);
    if (log) setMine((m) => [...m, log]);
    await db.transaction("rw", db.sessions, db.setLogs, async () => {
      if (log) await db.setLogs.put(log);
      await db.sessions.put(next);
    });
    if (done) {
      const fin = await finishSession(next, new Date());
      setS(fin);
      void keepScreenOn(false);
      ding();
    }
  }, []);

  // Run an action once at a time (protects against double taps).
  const act = useCallback(
    async (fn: () => Promise<void> | void) => {
      if (busy.current) return;
      busy.current = true;
      try {
        await fn();
      } finally {
        busy.current = false;
      }
    },
    [],
  );

  // Rest timer: "tik" every second for the last 5 seconds, ding + banner at the end.
  const lastBeep = useRef<number | null>(null);
  useEffect(() => {
    if (!s || s.status !== "in_progress" || s.currentStep.phase !== "rest" || !s.currentStep.restEndsAt) return;
    const remaining = Math.ceil((s.currentStep.restEndsAt - now) / 1000);
    if (remaining <= 5 && remaining >= 1 && lastBeep.current !== remaining) {
      lastBeep.current = remaining;
      tick();
    }
    if (now >= s.currentStep.restEndsAt) {
      lastBeep.current = null;
      const late = Math.round((now - s.currentStep.restEndsAt) / 1000);
      let next = E.endRest(s, now, true);
      if (late > 5) next = { ...next, currentStep: { ...next.currentStep, coachNote: `Istirahat selesai ${late} detik lalu, ayo lanjut!` } };
      ding();
      void commit(next);
    }
  }, [now, s, commit]);

  // Countdown work timer mode: beep once at zero.
  const workBeeped = useRef<number | null>(null);
  useEffect(() => {
    if (!s || !settings || settings.workTimerMode !== "countdown" || s.currentStep.phase !== "running" || E.inWarmup(s)) return;
    const started = s.currentStep.workStartedAt ?? now;
    if (now - started >= settings.workTimerSec * 1000 && workBeeped.current !== started) {
      workBeeped.current = started;
      ding();
    }
  }, [now, s, settings]);

  if (s === undefined || !settings) return <div className="screen" />;
  if (s === null) {
    return (
      <main className="screen session center" style={{ justifyContent: "center", alignItems: "center" }}>
        <Buddy mood="idle" size={120} />
        <div className="h2">Sesi ini tidak ditemukan.</div>
        <button className="btn" onClick={() => go("", true)}>Ke Home</button>
      </main>
    );
  }

  const onAnyTap = () => {
    if (!unlocked.current) {
      unlocked.current = true;
      unlockAudio(settings.beepOverMusic);
    }
  };

  if (s.currentStep.phase === "summary" || s.status !== "in_progress") return <SummaryView s={s} onDone={() => go("", true)} />;

  const phase = s.currentStep.phase;
  const it = E.currentItem(s);
  const ex = getExercise(it.exerciseId);
  const totalItems = s.plan.length;
  const progress = E.completedWorkSetsBefore(s) / Math.max(1, E.plannedWorkSets(s));
  const warm = E.inWarmup(s);
  const st = states[it.exerciseId];
  const remainingItems = s.plan.filter((p, i) => i >= s.currentStep.itemIdx && !p.skipped && !p.painStopped).length;

  const buddy = sessionBuddy({ s, now, last, moment, planChange });
  const bumped = now - bump.at < 400;
  const says = (
    <BuddySays
      line={sheet === "pain" ? "Aku di sini." : lineFor(buddy.key, buddy.say, buddy.ctx)}
      mood={sheet === "pain" ? "worried" : buddy.mood}
      size={phase === "ready" ? 130 : 110}
      react={bumped ? bump.react : buddy.react}
      reactKey={`${buddy.key}|${bump.n}`}
      confetti={buddy.say === "record"}
    />
  );
  const note = (kind: Moment["kind"]) => setMoment({ kind, key: `${kind}-${Date.now()}`, at: Date.now() });
  const changePlan = (kind: PlanChange["kind"], next: Session) => setPlanChange({ kind, key: `${kind}-${Date.now()}`, slot: slotOf(next) });
  // Buddy moves on every tap, but only talks once the weight stops changing.
  const onWeight = (next: Session) => {
    const kg = E.currentItem(next).currentKg;
    if (kg !== it.currentKg) {
      const kind = weightKind(it.currentKg, kg, it.exerciseId);
      setBump({ n: bump.n + 1, at: Date.now(), react: kind === "weightUp" ? "up" : kind === "weightDown" ? "down" : "nod" });
      clearTimeout(sayTimer.current);
      if (kg != null) sayTimer.current = window.setTimeout(() => note(kind), 500);
    }
    void commit(next);
  };
  const skipExercise = async () => {
    const r = E.skipCurrentExercise(s, Date.now());
    if (!r.done) changePlan("skip", r.session);
    await commit(r.session, null, r.done);
  };

  const header = (
    <div className="col" style={{ gap: 8 }}>
      <div className="between">
        <button className="iconbtn" aria-label="Menu sesi" onClick={() => setSheet("menu")}>
          <Icon name="more" />
        </button>
        <div className="small bold muted">
          {phase === "warmup" ? DAY_TITLE[s.dayType] : `Latihan ${s.currentStep.itemIdx + 1} dari ${totalItems}`}
        </div>
        <button className="linkbtn" onClick={() => setSheet("end")}>Akhiri</button>
      </div>
      <Progress value={progress} />
    </div>
  );

  let body;
  if (phase === "warmup") {
    const started = s.currentStep.workStartedAt ?? now;
    const left = 300 - (now - started) / 1000;
    body = (
      <>
        <div className="col center" style={{ alignItems: "center", gap: 6 }}>
          <div className="title">Pemanasan dulu</div>
          <div className="muted bold">5 menit sepeda statis, rowing, atau jalan cepat di treadmill.</div>
        </div>
        <TimerRing fraction={Math.max(0, left) / 300}>
          <div className="time">{fmtClock(Math.max(0, left))}</div>
          <div className="small bold muted">{left > 0 ? "pemanasan umum" : "selesai!"}</div>
        </TimerRing>
        {says}
        <div className="grow" />
        <button className="btn primary block" onClick={() => act(() => commit(E.finishWarmup(s)))}>
          {left > 0 ? "Lewati, langsung latihan" : "Lanjut ke latihan"}
        </button>
      </>
    );
  } else if (phase === "intro") {
    body = (
      <IntroView
        s={s}
        buddy={buddy}
        changed={planChange?.slot === slotOf(s)}
        bump={bump}
        onWeight={(kg) => onWeight(E.setWeight(s, kg))}
        onReady={() => act(() => commit(E.startSet(s, Date.now())))}
        onSwap={() => setSheet("swap")}
        onSkip={() => act(skipExercise)}
      />
    );
  } else if (phase === "ready") {
    const alert = s.currentStep.alertAt && now - s.currentStep.alertAt < 8000;
    const w = warm ? it.warmups[s.currentStep.warmupIdx] : null;
    body = (
      <>
        <div className="col center" style={{ alignItems: "center", gap: 4 }}>
          <div className="small bold muted">{ex.name}</div>
          <div className={`title ${alert ? "alert" : ""}`} style={{ fontSize: 34 }}>
            {w ? `Pemanasan ${s.currentStep.warmupIdx + 1} dari ${it.warmups.length}` : alert ? `Ayo, set ke-${s.currentStep.setNo}!` : `Set ${s.currentStep.setNo} dari ${it.sets}`}
          </div>
        </div>
        {says}
        {s.currentStep.coachNote && <div className="card tip small bold strong center">{s.currentStep.coachNote}</div>}
        {w ? (
          <div className="card center col" style={{ gap: 4 }}>
            <div className="label">Pemanasan ringan</div>
            <div className="title tabnum">{weightLabel(w.weightKg, ex)} × {w.reps}</div>
            <div className="small muted">Tidak dihitung untuk progres.</div>
          </div>
        ) : (
          <div className="card col">
            <div className="between">
              <div className="label">Beban set ini</div>
              <div className="small bold muted">target {it.repMin}–{it.repMax} rep</div>
            </div>
            <WeightStepper value={it.currentKg} step={ex.weightIncrementKg} placeholder={ex.placeholder} unit={unitOf(ex)} onChange={(kg) => onWeight(E.setWeight(s, kg))} />
            {weightHint(it.currentKg, ex) && <div className="tiny muted bold center">{weightHint(it.currentKg, ex)}</div>}
            {repHint(st, it, s.currentStep.setNo).goal && <div className="small bold strong center">{repHint(st, it, s.currentStep.setNo).goal}</div>}
          </div>
        )}
        <div className="grow" />
        {w && (
          <button className="btn ghost" onClick={() => act(() => commit(E.skipWarmupSets(s)))}>Lewati pemanasan</button>
        )}
        <button className="btn primary block" disabled={!w && it.currentKg == null} onClick={() => act(() => commit(E.startSet(s, Date.now())))}>
          <Icon name="play" size={20} fill="#fff" stroke="#fff" />
          Mulai
        </button>
      </>
    );
  } else if (phase === "running" || phase === "log") {
    const started = s.currentStep.workStartedAt ?? now;
    const elapsed = ((phase === "log" ? (s.currentStep.workEndedAt ?? now) : now) - started) / 1000;
    const countdown = settings.workTimerMode === "countdown" && !warm;
    const left = settings.workTimerSec - elapsed;
    const w = warm ? it.warmups[s.currentStep.warmupIdx] : null;
    body = (
      <>
        <div className="col center" style={{ alignItems: "center", gap: 4 }}>
          <div className="h2">{ex.name}</div>
          <div className="small bold muted">{w ? `Pemanasan ${s.currentStep.warmupIdx + 1} dari ${it.warmups.length}` : `Set ${s.currentStep.setNo} dari ${it.sets}`}</div>
        </div>
        {says}
        <TimerRing fraction={countdown ? Math.max(0, left) / settings.workTimerSec : (elapsed % 60) / 60}>
          <div className="time">{fmtClock(countdown ? Math.max(0, left) : elapsed)}</div>
          <div className="small bold muted">{countdown ? (left > 0 ? "sisa waktu" : "waktu habis") : "berjalan"}</div>
        </TimerRing>
        <div className="center">
          <div className="h2 tabnum">{w ? weightLabel(w.weightKg, ex) : weightLabel(it.currentKg, ex)}</div>
          <div className="small bold muted">target {w ? w.reps : `${it.repMin}–${it.repMax}`} rep</div>
        </div>
        <div className="grow" />
        <div className="row">
          <button className="btn danger" onClick={() => setSheet("pain")}>
            <Icon name="alert" size={18} />
            Sakit / nyeri
          </button>
          <button
            className="btn primary grow"
            onClick={() =>
              act(async () => {
                if (w) {
                  const r = E.completeWarmupSet(s, Date.now());
                  await commit(r.session, r.log);
                } else await commit(E.finishWorkSet(s, Date.now()));
              })
            }
          >
            <Icon name="check" size={22} />
            Selesai
          </button>
        </div>
        {phase === "log" && (
          <LogSheet
            key={`${s.currentStep.itemIdx}-${s.currentStep.setNo}`}
            s={s}
            elapsedSec={Math.round(((s.currentStep.workEndedAt ?? now) - started) / 1000)}
            hint={repHint(st, it, s.currentStep.setNo)}
            onSkipSet={() =>
              act(async () => {
                const r = E.skipSet(s, Date.now());
                await commit(r.session, null, r.done);
              })
            }
            onPain={() => setSheet("pain")}
            onSave={(reps, rir) =>
              act(async () => {
                const r = E.saveWorkSet(s, reps, rir, Date.now());
                await commit(r.session, r.log, r.done);
              })
            }
          />
        )}
      </>
    );
  } else {
    // rest
    const ends = s.currentStep.restEndsAt ?? now;
    const total = s.currentStep.restTotalSec ?? 60;
    const left = Math.max(0, (ends - now) / 1000);
    const toIntro = s.currentStep.restNext === "intro";
    const nextEx = getExercise(E.currentItem(s).exerciseId);
    const sug = s.currentStep.suggestion;
    body = (
      <>
        <div className="col" style={{ gap: 4 }}>
          <div className="title center">Istirahat</div>
          {says}
        </div>
        <TimerRing fraction={left / total}>
          <div className="time">{fmtClock(left)}</div>
          <div className="small bold muted">dari {fmtClock(total)}</div>
        </TimerRing>
        <div className="row">
          <button className="btn white grow" onClick={() => { note("restLess"); void commit(E.adjustRest(s, -15, Date.now())); }}>−15 dtk</button>
          <button className="btn white grow" onClick={() => { note("restMore"); void commit(E.adjustRest(s, 15, Date.now())); }}>+15 dtk</button>
          <button className="btn grow" onClick={() => act(() => { note("restSkip"); return commit(E.endRest(s, Date.now(), false)); })}>Lewati</button>
        </div>
        <div className="card row">
          <div className="grow">
            <div className="label">Berikutnya</div>
            <div className="bold strong">
              {toIntro
                ? nextEx.name
                : warm
                  ? `Pemanasan ${s.currentStep.warmupIdx + 1} · ${weightLabel(it.warmups[s.currentStep.warmupIdx].weightKg, ex)}`
                  : `Set ${s.currentStep.setNo} dari ${it.sets} · ${weightLabel(it.currentKg, ex)} · ${it.repMin}–${it.repMax} rep`}
            </div>
          </div>
        </div>
        {sug ? (
          <div className="card tip col">
            <div className="bold strong">{sug.text}</div>
            <div className="row">
              <button className="btn sm yellow grow" style={{ boxShadow: "none", marginBottom: 0 }} onClick={() => onWeight(E.applySuggestion(s, Date.now()))}>{sug.addRestSec ? "Tambah 1 menit" : `Pakai ${fmtKg(sug.weightKg)} kg`}</button>
              <button className="btn sm white grow" onClick={() => void commit(E.dismissSuggestion(s))}>{sug.addRestSec ? "Nggak usah" : `Tetap ${fmtKg(it.currentKg ?? 0)} kg`}</button>
            </div>
          </div>
        ) : (
          s.currentStep.coachNote && <div className="card tip small bold strong">{s.currentStep.coachNote}</div>
        )}
      </>
    );
  }

  return (
    <main className="screen session" onPointerDown={onAnyTap}>
      {header}
      {body}

      {sheet === "menu" && (
        <Sheet onClose={() => setSheet(null)}>
          <div className="h2">Menu sesi</div>
          {phase !== "warmup" && (
            <button
              className="btn block white"
              onClick={() =>
                act(async () => {
                  setSheet(null);
                  await skipExercise();
                })
              }
            >
              Lewati {ex.name}
            </button>
          )}
          <button className="btn block white" onClick={() => setSheet("end")}>Akhiri sesi sekarang</button>
          <button className="btn block ghost" onClick={() => go("")}>Ke Home (sesi tetap tersimpan)</button>
        </Sheet>
      )}

      {sheet === "end" && (
        <Sheet onClose={() => setSheet(null)}>
          <div className="row">
            <Buddy mood="soft" size={64} />
            <div className="col" style={{ gap: 4 }}>
              <div className="h2">Yakin mau selesai sekarang?</div>
              <div className="small muted">
                {remainingItems > 1
                  ? `Masih ada ${remainingItems} latihan. Kalau capek, lewati ${ex.name} saja dan lanjut ke yang berikutnya. Nggak harus berhenti semua kok.`
                  : remainingItems === 1
                    ? `Tinggal ${ex.name} saja. Satu set lagi juga sudah bagus.`
                    : "Set yang sudah dicatat tetap tersimpan."}
              </div>
            </div>
          </div>
          <button className="btn block primary" onClick={() => setSheet(null)}>Lanjut latihan</button>
          {phase !== "warmup" && remainingItems > 1 && (
            <button
              className="btn block white"
              onClick={() =>
                act(async () => {
                  setSheet(null);
                  await skipExercise();
                })
              }
            >
              Lewati {ex.name} saja
            </button>
          )}
          <div className="tiny muted center">Set yang sudah dikerjakan tetap tersimpan, dan latihan yang dilewati tidak dihitung gagal.</div>
          <button
            className="btn ghost"
            onClick={() =>
              act(async () => {
                setSheet(null);
                const fin = await finishSession(s, new Date());
                setS(fin);
                void keepScreenOn(false);
              })
            }
          >
            Selesai sekarang
          </button>
        </Sheet>
      )}

      {sheet === "pain" && (
        <PainSheet
          s={s}
          onClose={() => setSheet(null)}
          onConfirm={(reps, action) =>
            act(async () => {
              setSheet(null);
              const r = E.reportPain(s, reps, action, states, Date.now());
              if (!r.done) changePlan("pain", r.session);
              await commit(r.session, r.log, r.done);
            })
          }
        />
      )}

      {sheet === "swap" && (
        <SwapSheet
          s={s}
          onClose={() => setSheet(null)}
          onSwap={(altId, makeDefault) =>
            act(async () => {
              setSheet(null);
              const next = E.swapExercise(s, altId, states, new Date());
              changePlan("swap", next);
              await commit(next);
              if (makeDefault) {
                const swaps = { ...settings.exerciseSwaps };
                if (altId === it.routineExerciseId) delete swaps[it.routineExerciseId];
                else swaps[it.routineExerciseId] = altId;
                await saveSettings({ exerciseSwaps: swaps });
                setSettings({ ...settings, exerciseSwaps: swaps });
              }
            })
          }
        />
      )}
    </main>
  );
}

function unitOf(ex: ReturnType<typeof getExercise>) {
  if (ex.assisted) return "kg bantuan";
  if (ex.barWeightKg || ex.equipment === "ezbar") return "kg total";
  return ex.weightMode === "perHand" ? "kg per tangan" : "kg";
}

function IntroView({ s, buddy, changed, bump, onWeight, onReady, onSwap, onSkip }: { s: Session; buddy: BuddyState; changed: boolean; bump: { n: number; react: BuddyReaction }; onWeight: (kg: number | null) => void; onReady: () => void; onSwap: () => void; onSkip: () => void }) {
  const it = E.currentItem(s);
  const ex = getExercise(it.exerciseId);
  const muscles = ex.primaryMuscles.map((m) => MUSCLE_LABEL[m]).join(", ");
  const video = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} proper form`)}`;
  const firstTime = it.trend === "new";
  return (
    <>
      {(s.currentStep.transitionNote || changed) && (
        <div className="card tip row">
          <Buddy mood={buddy.mood} size={64} react={buddy.react} reactKey={buddy.key} />
          <div className="grow">
            {s.currentStep.transitionNote && <div className="bold strong">{s.currentStep.transitionNote}</div>}
            <div className="small bold muted">{lineFor(buddy.key, buddy.say, buddy.ctx)}</div>
          </div>
        </div>
      )}
      <div className="card col">
        <div className="between" style={{ alignItems: "flex-start" }}>
          <div>
            <div className="title" style={{ fontSize: 22 }}>{ex.name}</div>
            <div className="small bold muted">{it.sets} set × {it.repMin}–{it.repMax} rep · {muscles}</div>
          </div>
          {it.alternatives.length > 0 && (
            <button className="btn sm white" onClick={onSwap}>
              <Icon name="swap" size={16} />
              Ganti
            </button>
          )}
        </div>
        <div className="small">{ex.description}</div>
        <a className="row small bold" href={video} target="_blank" rel="noreferrer" style={{ color: "var(--strong)" }}>
          <Icon name="video" size={18} />
          Lihat contoh gerakan (butuh internet)
        </a>
      </div>

      <div className="card col">
        <div className="label">{firstTime ? "Beban yang kamu pakai" : "Beban rekomendasi"}</div>
        <WeightStepper value={it.currentKg} step={ex.weightIncrementKg} placeholder={ex.placeholder} unit={unitOf(ex)} onChange={onWeight} />
        {weightHint(it.currentKg, ex) && <div className="tiny muted bold center">{weightHint(it.currentKg, ex)}</div>}
        <div className="card tip small bold strong row" style={{ padding: 12 }}>
          <Buddy mood="idle" size={44} react={bump.n ? bump.react : undefined} reactKey={bump.n || undefined} />
          <span>{firstTime ? `Latihan baru! Pakai beban yang terasa pas buat ${it.repMin}–${it.repMax} rep, nanti aku yang hitung selanjutnya.` : it.reason}</span>
        </div>
      </div>

      {it.warmups.length > 0 && (
        <div className="card small">
          <b>Pemanasan dulu:</b> {it.warmups.map((w) => `${fmtKg(w.weightKg)} kg × ${w.reps}`).join(", ")}. Tidak dihitung untuk progres.
        </div>
      )}
      {firstTime && ex.category === "compound" && <div className="card small">Belum ada beban kerja, jadi pemanasan ringan sendiri dulu ya.</div>}

      <div className="card col" style={{ gap: 8 }}>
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

      {ex.safetyNotes && (
        <div className="card tip col small" style={{ gap: 6 }}>
          <div className="row bold strong"><Icon name="shield" size={18} /> Latihan sendirian</div>
          {ex.safetyNotes.map((n) => <div key={n}>{n}</div>)}
          {ex.minRir && <div>Untuk latihan ini, sisakan minimal 1–2 rep. Jangan sampai gagal total.</div>}
        </div>
      )}

      <button className="btn ghost" onClick={onSkip}>Lewati latihan ini</button>
      <div style={{ height: 70 }} />
      <div className="actionbar">
        <button className="btn primary block" disabled={it.currentKg == null} onClick={onReady}>
          {it.currentKg == null ? "Isi beban dulu" : it.warmups.length > 0 ? "Siap, mulai pemanasan" : "Siap"}
        </button>
      </div>
    </>
  );
}

function LogSheet({ s, elapsedSec, hint, onSave, onSkipSet, onPain }: { s: Session; elapsedSec: number; hint: ReturnType<typeof repHint>; onSave: (reps: number, rir: Rir) => void; onSkipSet: () => void; onPain: () => void }) {
  const it = E.currentItem(s);
  const ex = getExercise(it.exerciseId);
  const [reps, setReps] = useState(hint.reps);
  const [rir, setRir] = useState<Rir | null>(null);
  const lastReps = useRef(hint.reps); // reps before the last tap: Buddy hops up or squishes down
  const changeReps = (v: number) => {
    lastReps.current = reps;
    setReps(v);
  };
  return (
    <Sheet>
      <div className="center col" style={{ gap: 2, position: "relative" }}>
        <div style={{ position: "absolute", left: 4, top: 0, lineHeight: 0 }}>
          <Buddy
            mood={rir == null ? "thinking" : rir === "0" ? "tired" : rir === "1-2" ? "wave" : "proud"}
            size={58}
            react={reps > lastReps.current ? "up" : reps < lastReps.current ? "down" : undefined}
            reactKey={reps === hint.reps && lastReps.current === hint.reps ? undefined : reps}
          />
        </div>
        <div className="title">Set {s.currentStep.setNo} selesai!</div>
        <div className="small bold muted">{weightLabel(it.currentKg, ex)} · {elapsedSec} detik</div>
      </div>
      <div className="col">
        <div className="h2 center">Berapa rep berhasil?</div>
        <RepStepper value={reps} onChange={changeReps} />
        <div className="tiny muted center bold">{hint.source} · target {it.repMin}–{it.repMax}</div>
      </div>
      <div className="col">
        <div className="h2 center">Masih kuat berapa rep lagi?</div>
        <div className="seg">
          {([["0", "habis"], ["1-2", "pas"], ["3+", "masih ringan"]] as [Rir, string][]).map(([v, sub]) => (
            <button key={v} className={rir === v ? "on" : ""} onClick={() => setRir(v)} aria-pressed={rir === v}>
              <span className="big">{v === "1-2" ? "1–2" : v}</span>
              <span className="s">{sub}</span>
            </button>
          ))}
        </div>
      </div>
      {reps <= 0 ? (
        <button className="btn primary block" onClick={onSkipSet}>0 rep, lewati set ini</button>
      ) : (
        <button className="btn primary block" disabled={rir == null} onClick={() => rir && onSave(reps, rir)}>
          {rir == null ? "Pilih sisa rep dulu" : "Simpan & Istirahat"}
        </button>
      )}
      <button className="btn ghost" onClick={onPain}>
        <Icon name="alert" size={18} />
        Sakit / nyeri
      </button>
    </Sheet>
  );
}

function PainSheet({ s, onClose, onConfirm }: { s: Session; onClose: () => void; onConfirm: (reps: number, action: { kind: "skip" } | { kind: "swap"; altId: string }) => void }) {
  const it = E.currentItem(s);
  const ex = getExercise(it.exerciseId);
  const [reps, setReps] = useState(0);
  const working = !E.inWarmup(s);
  return (
    <Sheet onClose={onClose}>
      <div className="row">
        <Buddy mood="worried" size={64} calm />
        <div className="bold strong">Oke, berhenti dulu. Kalau nyerinya tajam atau tidak hilang, cek ke dokter atau fisioterapis ya.</div>
      </div>
      {working && (
        <div className="col">
          <div className="h2 center">Sempat berapa rep?</div>
          <RepStepper value={reps} onChange={setReps} />
        </div>
      )}
      <div className="small muted center">{ex.name} dihentikan untuk hari ini, dan bebannya tidak akan dinaikkan.</div>
      {it.alternatives.map((alt) => (
        <button key={alt} className="btn block yellow" onClick={() => onConfirm(reps, { kind: "swap", altId: alt })}>
          Ganti dengan {getExercise(alt).name}
        </button>
      ))}
      <button className="btn block white" onClick={() => onConfirm(reps, { kind: "skip" })}>Lewati latihan ini</button>
      <button className="btn ghost" onClick={onClose}>Batal, tidak apa-apa</button>
    </Sheet>
  );
}

function SwapSheet({ s, onClose, onSwap }: { s: Session; onClose: () => void; onSwap: (altId: string, makeDefault: boolean) => void }) {
  const it = E.currentItem(s);
  const [makeDefault, setMakeDefault] = useState(false);
  return (
    <Sheet onClose={onClose}>
      <div className="h2">Ganti {getExercise(it.exerciseId).name}</div>
      <div className="small muted">Alat penuh atau tidak ada? Pilih penggantinya. Beban pengganti dihitung terpisah.</div>
      {it.alternatives.map((alt) => (
        <button key={alt} className="btn block white" onClick={() => onSwap(alt, makeDefault)}>
          {getExercise(alt).name}
          {alt === it.routineExerciseId ? " (asli)" : ""}
        </button>
      ))}
      <label className="row small bold" style={{ padding: "4px 0" }}>
        <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} style={{ width: 22, height: 22 }} />
        Jadikan default untuk sesi berikutnya
      </label>
      <button className="btn ghost" onClick={onClose}>Batal</button>
    </Sheet>
  );
}

export function SummaryView({ s, onDone, fromHistory }: { s: Session; onDone: () => void; fromHistory?: boolean }) {
  const [notes, setNotes] = useState(s.notes ?? "");
  const sum = s.summary;
  const save = async () => {
    const row = await db.sessions.get(s.id);
    if (row && (row.notes ?? "") !== notes) await db.sessions.put({ ...row, notes });
  };
  const done = s.status === "completed";
  const pain = s.plan.some((p) => p.painStopped);
  const records = sum?.prs.length ?? 0;
  const say = pain ? (done ? "doneCare" : "endedCare") : !done ? "ended" : records ? "doneRecord" : "done";
  const party = done && !pain;
  return (
    <main className="screen session">
      <div className="col center" style={{ alignItems: "center", gap: 6, marginTop: 10 }}>
        <BuddySays
          layout="stack"
          line={lineFor(`summary-${s.id}`, say, { day: DAY_TITLE[s.dayType], n: records || sum?.setsDone })}
          mood={party ? (fromHistory ? "proud" : "celebrate") : "soft"}
          size={150}
          calm={pain}
          confetti={party && !fromHistory}
        />
        <div className="title">{done ? `Selamat! ${DAY_TITLE[s.dayType]} selesai.` : `${DAY_TITLE[s.dayType]} diakhiri.`}</div>
        <div className="muted bold">
          {fromHistory
            ? longDate(new Date(s.startedAt))
            : done
              ? "Kerja bagus hari ini."
              : "Kurang dari setengah set dikerjakan, tapi semua set tetap tersimpan."}
        </div>
      </div>
      {sum && (
        <>
          <div className="row">
            <div className="card grow center"><div className="title tabnum">{Math.round(sum.durationSec / 60)}</div><div className="tiny bold muted">menit</div></div>
            <div className="card grow center"><div className="title tabnum">{fmtKg(sum.volumeKg)}</div><div className="tiny bold muted">kg volume</div></div>
            <div className="card grow center"><div className="title tabnum">{sum.setsDone}/{sum.setsPlanned}</div><div className="tiny bold muted">set</div></div>
          </div>
          {sum.prs.length > 0 && (
            <div className="card tip col" style={{ gap: 6 }}>
              <div className="row bold strong"><Icon name="trophy" size={20} /> Rekor baru</div>
              {sum.prs.map((p) => (
                <div key={p.exerciseId} className="small bold">{getExercise(p.exerciseId).name} {fmtKg(p.weightKg)} kg × {p.reps} rep</div>
              ))}
            </div>
          )}
          {sum.increases.length > 0 && (
            <div className="card col" style={{ gap: 6 }}>
              <div className="h2">Untuk sesi berikutnya</div>
              {sum.increases.map((p) => (
                <div key={p.exerciseId} className="between small">
                  <span className="bold strong">{getExercise(p.exerciseId).name}</span>
                  <span className="bold tabnum">{fmtKg(p.fromKg)} → {fmtKg(p.toKg)} kg</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <div className="col">
        <div className="label">Catatan (opsional)</div>
        <textarea className="field" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={save} placeholder="Misal: bahu agak pegal, tidur kurang" />
      </div>
      <button
        className="btn primary block"
        onClick={async () => {
          await save();
          onDone();
        }}
      >
        {fromHistory ? "Tutup" : "Selesai"}
      </button>
    </main>
  );
}
