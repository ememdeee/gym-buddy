import { useEffect, useMemo, useState } from "react";
import { useAppData } from "../app/useData";
import { go } from "../app/router";
import { daysAgo, longDate, minutes, shortDate } from "../app/format";
import { Buddy } from "../components/Buddy";
import { BuddySays } from "../mascot/BuddySays";
import { homeHello } from "../mascot/homeBuddy";
import { lineFor } from "../coach/messages";
import { Icon } from "../components/Icon";
import { MuscleSheet } from "../components/MuscleSheet";
import { Sheet } from "../components/ui";
import { deloadOffer, endDeload, isDeload, lastDeloadDay, snoozeDeload, startDeload } from "../coach/deload";
import { dayHistory, trainingHistory } from "../coach/history";
import { recommendDay, weekStart, weekStreak } from "../coach/recommendDay";
import { fullBodyFit, muscleStatus } from "../coach/volume";
import { reviewDue } from "../coach/weekly";
import { saveSettings } from "../db/db";
import { DAY_LABEL, DAY_SHORT, DAY_TITLE } from "../data/routines";
import type { DayType } from "../data/types";
import { isIOS, isStandalone } from "../platform/install";
import { finishSession } from "../session/actions";
import { fmtKg } from "../coach/progression";

const ORDER_UI: DayType[] = ["push", "pull", "legs"];
const WEEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const WELCOME = [
  ["Pilih hari", "Aku sarankan Push, Pull, atau Leg dari kondisi ototmu."],
  ["Isi beban yang terasa pas", "Cukup sekali di tiap latihan baru, sesudah itu aku yang hitung."],
  ["Catat rep dan sisa tenaga", "Dari situ aku tahu kapan beban naik, tetap, atau turun."],
];
const WELCOME_KEY = "gym-buddy:welcome";

function welcomeSeen(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) != null;
  } catch {
    return true; // storage is blocked: rather no introduction than one on every visit
  }
}

export function Home() {
  const data = useAppData();
  const [selected, setSelected] = useState<DayType | null>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [confirmAgain, setConfirmAgain] = useState(false);
  const [musclesOpen, setMusclesOpen] = useState(false);
  const [welcome, setWelcome] = useState(() => !welcomeSeen());
  const closeWelcome = () => {
    setWelcome(false);
    try {
      localStorage.setItem(WELCOME_KEY, "1");
    } catch {
      /* only this visit */
    }
  };
  const now = useMemo(() => new Date(), []);

  // Buddy arrives waving (or half asleep after days away), then settles down.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 4500);
    return () => clearTimeout(t);
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const hist = dayHistory(data.sessions, data.logs);
    const training = trainingHistory(data.sessions, data.logs);
    const light = isDeload(data.settings, now) ? lastDeloadDay(data.settings) : null;
    const offer = deloadOffer(data.sessions, data.logs, data.settings, now);
    const opts = { order: data.settings.dayPriority, resetGapDays: data.settings.resetGapDays, deload: light != null };
    const rec = recommendDay(training, now, opts);
    const lastByDay: Record<DayType, string | null> = { push: null, pull: null, legs: null };
    for (const h of hist) lastByDay[h.dayType] = h.at.toISOString();
    const ws = weekStart(now).getTime();
    const thisWeek = hist.filter((h) => h.at.getTime() >= ws);
    const weekDays = new Map<number, DayType>();
    for (const h of thisWeek) weekDays.set((h.at.getDay() + 6) % 7, h.dayType);
    const active = data.sessions.find((s) => s.status === "in_progress") ?? null;
    const finished = data.sessions.filter((s) => s.status !== "in_progress");
    const last = finished[finished.length - 1] ?? null;
    const lastBackup = data.settings.lastBackupAt ? new Date(data.settings.lastBackupAt) : null;
    const sessionsSinceBackup = finished.filter((s) => !lastBackup || new Date(s.startedAt) > lastBackup).length;
    const backupDue = sessionsSinceBackup >= 5 || (sessionsSinceBackup > 0 && (!lastBackup ? finished.length >= 3 : now.getTime() - lastBackup.getTime() > 7 * 86_400_000));
    // Already trained today? Then the coach says rest, and recommends tomorrow's day.
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const doneToday = hist.filter((h) => h.at.getTime() >= today.getTime()).map((h) => h.dayType);
    const tomorrow = new Date(now); // same time tomorrow
    tomorrow.setDate(tomorrow.getDate() + 1);
    const recTomorrow = doneToday.length ? recommendDay(training, tomorrow, opts) : null;
    return { light, offer, rec, recTomorrow, doneToday, lastByDay, thisWeek, weekDays, streak: weekStreak(hist, now), active, last, backupDue, muscles: muscleStatus(training, now), fullBody: fullBodyFit(training, now), review: reviewDue(data.sessions, data.logs, data.settings.lastReviewWeek, now) };
  }, [data, now]);

  if (!data || !view) return <div className="screen" />;
  const trainedToday = view.doneToday.length > 0;
  // Rest is the advice: trained today already, or the coach says so. Picking a day overrides the second.
  const resting = trainedToday || (view.rec.rest && !selected);
  const suggested = view.recTomorrow?.dayType ?? view.rec.dayType;
  const day = selected ?? suggested;
  const todayIdx = (now.getDay() + 6) % 7;
  const standalone = isStandalone();
  const doneNames = view.doneToday.map((d) => DAY_TITLE[d]).join(" dan ");

  const hello = homeHello(now, view.last ? new Date(view.last.startedAt) : null);
  const mood = resting ? "rest" : settled ? "idle" : hello.away ? "sleepy" : "wave";

  let bubble: string;
  if (trainedToday) {
    bubble = selected
      ? `Hari ini kamu sudah ${doneNames}. Istirahat lebih bagus, ${DAY_TITLE[day]} besok ya?`
      : `${doneNames} hari ini sudah beres! Sekarang istirahat, otot tumbuh waktu pemulihan. ${view.recTomorrow?.rest ? `Besok boleh istirahat lagi, habis itu ${DAY_TITLE[suggested]}.` : `Besok ${DAY_TITLE[suggested]} ya.`}`;
  } else if (resting) {
    bubble = `${hello.text} ${view.rec.reason}`;
  } else {
    bubble = day === view.rec.dayType && !view.rec.rest ? `${hello.text} ${view.rec.reason} ${DAY_TITLE[day]} yuk?` : lineFor(`home-${day}-${now.getTime()}`, "pickDay", { day: DAY_TITLE[day] });
  }
  const startDay = () => (trainedToday ? setConfirmAgain(true) : go(`preview/${day}`));

  return (
    <main className="screen">
      <div className="between">
        <div className="small bold muted">{longDate(now)}</div>
        {view.streak > 0 && (
          <div className="pill">
            <Icon name="flame" size={15} fill="#FFC233" stroke="#1E1E22" width={2} />
            Streak {view.streak} minggu
          </div>
        )}
      </div>

      {view.active && (
        <div className="card dark col">
          <div className="bold">Sesi {DAY_TITLE[view.active.dayType]} belum selesai.</div>
          <div className="row">
            <button className="btn yellow grow" style={{ marginBottom: 5 }} onClick={() => go(`session/${view.active!.id}`)}>Lanjutkan</button>
            <button className="btn sm" style={{ background: "#3a3a42", color: "#fff" }} onClick={() => void finishSession(view.active!, new Date())}>Akhiri</button>
          </div>
        </div>
      )}

      {view.offer && !view.active && (
        <div className="card tip col">
          <div>
            <div className="bold strong">{view.offer.text}</div>
            <div className="small muted">7 hari: set setengahnya, beban sekitar 90%. Habis itu balik ke beban biasa.</div>
          </div>
          <div className="row">
            <button className="btn sm primary grow" onClick={() => void saveSettings(startDeload(now))}>Oke, deload</button>
            <button className="btn sm white grow" onClick={() => void saveSettings(snoozeDeload(now))}>Nanti dulu</button>
          </div>
        </div>
      )}

      <BuddySays
        layout="stack"
        line={bubble}
        mood={mood}
        size={150}
        label={resting ? "Buddy istirahat" : "Buddy menyapa"}
        react={selected ? "boing" : undefined}
        reactKey={selected ?? undefined}
        onPlay={() => setSettled(true)}
      />

      <div className="h2">{resting ? "Latihan berikutnya" : "Mau latihan apa hari ini?"}</div>
      <div className="daygrid" style={{ marginTop: 6 }}>
        {ORDER_UI.map((d) => (
          <button key={d} className={`daybtn ${d === day ? "selected" : ""}`} onClick={() => setSelected(d)} aria-pressed={d === day}>
            {d === suggested && <span className="badge">{trainedToday ? (view.recTomorrow?.rest ? "Berikutnya" : "Besok") : view.rec.rest ? "Paling siap" : "Saran Coach"}</span>}
            <Icon name={d === "push" ? "up" : d === "pull" ? "pull" : "legs"} size={26} stroke={d === day ? "#fff" : "#33333A"} />
            <span className="name">{DAY_LABEL[d]}</span>
            <span className="sub">{daysAgo(view.lastByDay[d], now)}</span>
          </button>
        ))}
      </div>

      {resting ? (
        <button className="btn white block" onClick={startDay}>
          Tetap latihan {DAY_TITLE[day]} hari ini
        </button>
      ) : (
        <button className="btn primary block" onClick={startDay}>
          <Icon name="play" size={20} fill="#fff" stroke="#fff" />
          Mulai {DAY_TITLE[day]}
        </button>
      )}

      {/* Notices come after the start button, so they never push it off the screen. Only the deload offer stays on top: it changes what is started. */}
      {view.light && !view.active && (
        <div className="card tip between">
          <div>
            <div className="bold strong">Minggu ringan</div>
            <div className="small muted">Sampai {longDate(view.light)}. Set dan beban sudah aku kurangi.</div>
          </div>
          <button className="btn sm white" onClick={() => void saveSettings(endDeload(data.sessions, data.settings, now))}>Akhiri</button>
        </div>
      )}

      {!standalone && (
        <button className="card tip row" style={{ border: 0, textAlign: "left" }} onClick={() => setInstallOpen(true)}>
          <Icon name="download" />
          <div className="grow">
            <div className="bold strong">Pasang ke Home Screen</div>
            <div className="small muted">Biar jalan offline dan datamu aman. Ketuk untuk caranya.</div>
          </div>
        </button>
      )}

      {view.review && !view.active && (
        <div className="card row" style={{ padding: "12px 8px 12px 16px" }}>
          <button className="row grow" style={{ border: 0, background: "none", padding: 0, textAlign: "left" }} onClick={() => go(`history/week/${view.review}`)}>
            <Buddy mood="ready" size={48} />
            <span className="grow">
              <span className="bold strong" style={{ display: "block" }}>Review minggu lalu siap</span>
              <span className="small muted">Lihat hasilmu dan satu saran dariku.</span>
            </span>
          </button>
          <button className="iconbtn" aria-label="Tutup review" onClick={() => void saveSettings({ lastReviewWeek: view.review })}>
            <Icon name="x" size={18} />
          </button>
        </div>
      )}

      {view.backupDue && !view.active && (
        <button className="card tip row" style={{ border: 0, textAlign: "left" }} onClick={() => go("settings")}>
          <Icon name="shield" />
          <div className="grow">
            <div className="bold strong">Waktunya backup data</div>
            <div className="small muted">Satu ketuk di Pengaturan, biar latihanmu nggak hilang.</div>
          </div>
        </button>
      )}

      <div className="card col">
        <div className="between">
          <div className="h2">Minggu ini</div>
          <div className="small bold muted">{view.thisWeek.length} sesi</div>
        </div>
        <div className="week">
          {WEEK.map((w, i) => {
            const t = view.weekDays.get(i);
            return (
              <div className="d" key={w}>
                <div className={`dot ${t ? "on" : ""} ${i === todayIdx ? "today" : ""}`}>{t ? DAY_SHORT[t] : ""}</div>
                {w}
              </div>
            );
          })}
        </div>
        <button className="btn sm white block" onClick={() => setMusclesOpen(true)}>Lihat kondisi otot</button>
      </div>

      {view.last && (
        <button className="card between" style={{ border: 0, textAlign: "left" }} onClick={() => go(`history/${view.last!.id}`)}>
          <div>
            <div className="label">Sesi terakhir</div>
            <div className="bold strong">{DAY_TITLE[view.last.dayType]} · {shortDate(new Date(view.last.startedAt))}</div>
            {view.last.summary && (
              <div className="small muted">
                {minutes(view.last.summary.durationSec)} · {fmtKg(view.last.summary.volumeKg)} kg volume
              </div>
            )}
          </div>
          <Icon name="chev" size={20} stroke="#5E5E66" />
        </button>
      )}

      {musclesOpen && <MuscleSheet muscles={view.muscles} fullBodyPerWeek={view.fullBody} onClose={() => setMusclesOpen(false)} />}

      {confirmAgain && (
        <Sheet onClose={() => setConfirmAgain(false)}>
          <div className="row">
            <Buddy mood="rest" size={70} />
            <div className="col" style={{ gap: 4 }}>
              <div className="h2">Yakin mau latihan lagi hari ini?</div>
              <div className="small muted">
                {view.doneToday.includes(day)
                  ? `Kamu sudah ${DAY_TITLE[day]} hari ini. Otot yang sama butuh waktu untuk pulih, jadi latihan lagi sekarang malah bisa menghambat progres.`
                  : `Kamu sudah ${doneNames} hari ini. Badan butuh istirahat juga supaya besok lebih kuat. Kalau memang masih segar, boleh kok.`}
              </div>
            </div>
          </div>
          <button className="btn primary block" onClick={() => setConfirmAgain(false)}>Istirahat dulu</button>
          <button
            className="btn block white"
            onClick={() => {
              setConfirmAgain(false);
              go(`preview/${day}`);
            }}
          >
            Tetap latihan {DAY_TITLE[day]}
          </button>
        </Sheet>
      )}

      {welcome && data.sessions.length === 0 && (
        <Sheet onClose={closeWelcome}>
          <div className="row">
            <Buddy mood="wave" size={84} />
            <div>
              <div className="title">Halo! Aku {data.settings.mascotName}.</div>
              <div className="small muted">Coach latihanmu. Begini cara mainnya:</div>
            </div>
          </div>
          <div className="list">
            {WELCOME.map(([title, text], i) => (
              <div className="item" key={title}>
                <div className="num">{i + 1}</div>
                <div className="grow">
                  <div className="bold strong">{title}</div>
                  <div className="small muted">{text}</div>
                </div>
              </div>
            ))}
          </div>
          {!standalone && (
            <button className="btn block white" onClick={() => { closeWelcome(); setInstallOpen(true); }}>
              <Icon name="download" size={18} />
              Pasang ke Home Screen dulu
            </button>
          )}
          <button className="btn primary block" onClick={closeWelcome}>Oke, siap</button>
        </Sheet>
      )}

      {installOpen && (
        <Sheet onClose={() => setInstallOpen(false)}>
          <div className="title">Pasang Gym Buddy</div>
          {isIOS() ? (
            <ol className="col" style={{ paddingLeft: 20, margin: 0, fontSize: 16 }}>
              <li>Buka halaman ini di <b>Safari</b>.</li>
              <li>Ketuk tombol <b>Share</b> (kotak dengan panah ke atas).</li>
              <li>Pilih <b>Add to Home Screen</b>, lalu <b>Add</b>.</li>
            </ol>
          ) : (
            <div>Buka menu browser lalu pilih <b>Install app</b> atau <b>Add to Home Screen</b>.</div>
          )}
          <div className="card tip small">Data di Safari dan di app yang terpasang itu terpisah. Setelah dipasang, buka Gym Buddy dari ikon di Home Screen saja.</div>
          <button className="btn block" onClick={() => setInstallOpen(false)}>Oke</button>
        </Sheet>
      )}
    </main>
  );
}
