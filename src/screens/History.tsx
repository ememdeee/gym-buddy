import { useMemo, useState } from "react";
import { useAppData } from "../app/useData";
import { go } from "../app/router";
import { dayName, minutes, monthTitle, shortDate } from "../app/format";
import { Buddy } from "../components/Buddy";
import { SaysText, useChatter } from "../mascot/BuddySays";
import { lineFor } from "../coach/messages";
import { Icon } from "../components/Icon";
import { DAY_SHORT, DAY_TITLE } from "../data/routines";
import { fmtKg } from "../coach/progression";
import { computeStates } from "../coach/history";
import { progressByExercise } from "../coach/progress";
import { Sparkline } from "../components/ProgressChart";
import { getExercise } from "../data/exercises";

const WEEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function History({ tab = "sessions" }: { tab?: "sessions" | "exercises" }) {
  const data = useAppData();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const view = useMemo(() => {
    if (!data) return null;
    const finished = data.sessions.filter((s) => s.status !== "in_progress").reverse();
    const byDay = new Map<string, string>();
    for (const s of finished) {
      const d = new Date(s.startedAt);
      byDay.set(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, DAY_SHORT[s.dayType]);
    }
    const states = computeStates(data.sessions, data.logs);
    const exercises = Object.values(states)
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => b.lastPerformedAt.localeCompare(a.lastPerformedAt));
    return { finished, byDay, exercises, progress: progressByExercise(data.sessions, data.logs) };
  }, [data]);

  const [opened] = useState(() => Date.now());
  const count = view?.finished.length;
  const { text: buddyText, play } = useChatter(count == null ? "" : lineFor(`history-${opened}-${count > 0}`, count ? "history" : "historyEmpty", { n: count }));

  if (!data || !view) return <div className="screen" />;

  const first = new Date(month);
  const lead = (first.getDay() + 6) % 7;
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = new Date();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  const inMonth = view.finished.filter((s) => {
    const d = new Date(s.startedAt);
    return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
  });

  return (
    <main className="screen">
      <div className="between">
        <div className="grow col" style={{ gap: 4 }}>
          <div className="title">Riwayat</div>
          <SaysText text={buddyText} />
        </div>
        {view.finished.length > 0 && <Buddy mood="idle" size={72} react="nod" reactKey={tab} onPlay={play} />}
      </div>

      <div className="chips">
        <button className={`chip ${tab === "sessions" ? "on" : ""}`} onClick={() => go("history", true)}>Sesi</button>
        <button className={`chip ${tab === "exercises" ? "on" : ""}`} onClick={() => go("history/exercises", true)}>Beban per latihan</button>
      </div>

      {view.finished.length === 0 ? (
        <div className="card col center" style={{ alignItems: "center", padding: 28 }}>
          <Buddy mood="wave" size={110} onPlay={play} />
          <div className="h2">Belum ada latihan.</div>
          <div className="small muted">Sesi pertamamu akan muncul di sini.</div>
        </div>
      ) : tab === "sessions" ? (
        <>
          <button className="card between" style={{ border: 0, textAlign: "left" }} onClick={() => go("history/week")}>
            <div>
              <div className="bold strong">Review mingguan</div>
              <div className="small muted">Sesi, set per otot, rekor, dan satu saran.</div>
            </div>
            <Icon name="chev" size={20} stroke="#5E5E66" />
          </button>

          <div className="card col">
            <div className="between">
              <button className="iconbtn" aria-label="Bulan sebelumnya" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
                <Icon name="back" />
              </button>
              <div className="h2">{monthTitle(month)}</div>
              <button className="iconbtn" aria-label="Bulan berikutnya" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
                <Icon name="chev" />
              </button>
            </div>
            <div className="cal">
              {WEEK.map((w) => <div className="h" key={w}>{w}</div>)}
              {cells.map((d, i) => {
                if (d == null) return <div key={`e${i}`} />;
                const label = view.byDay.get(`${month.getFullYear()}-${month.getMonth()}-${d}`);
                const isToday = d === today.getDate() && month.getMonth() === today.getMonth() && month.getFullYear() === today.getFullYear();
                return (
                  <div key={d} className={`c ${label ? "on" : ""} ${isToday ? "today" : ""}`} title={label ?? ""}>
                    {label ?? d}
                  </div>
                );
              })}
            </div>
            <div className="tiny muted bold center">{inMonth.length} sesi bulan ini · Ps = Push, Pl = Pull, Lg = Leg</div>
          </div>

          <div className="card list">
            {view.finished.map((s) => (
              <button key={s.id} className="item" style={{ border: 0, borderBottom: "1px solid var(--border)", background: "none", textAlign: "left", width: "100%" }} onClick={() => go(`history/${s.id}`)}>
                <div className="num">{DAY_SHORT[s.dayType]}</div>
                <div className="grow">
                  <div className="bold strong">
                    {DAY_TITLE[s.dayType]}
                    {s.status === "abandoned" ? " (diakhiri)" : ""}
                    {s.mode === "short" ? " · mepet" : ""}
                  </div>
                  <div className="small muted">
                    {dayName(new Date(s.startedAt))}, {shortDate(new Date(s.startedAt))}
                    {s.summary ? ` · ${minutes(s.summary.durationSec)} · ${fmtKg(s.summary.volumeKg)} kg` : ""}
                  </div>
                </div>
                <Icon name="chev" size={18} stroke="#5E5E66" />
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="card list">
          {view.exercises.map((st) => {
            const ex = getExercise(st.exerciseId);
            const p = view.progress.get(st.exerciseId);
            return (
              <button className="item plain" key={st.exerciseId} onClick={() => go(`history/exercise/${st.exerciseId}`)}>
                <div className="grow">
                  <div className="bold strong">{ex.name}</div>
                  <div className="small muted">
                    Sekarang {fmtKg(st.workingWeightKg)} kg · sesi depan {fmtKg(st.nextWeightKg)} kg
                    {st.bestE1rmKg > 0 ? ` · perkiraan 1RM ${fmtKg(Math.round(st.bestE1rmKg * 2) / 2)} kg` : ""}
                  </div>
                </div>
                {p && <Sparkline values={p.points.filter((x) => x.score != null).slice(-12).map((x) => (p.metric === "reps" ? x.reps : x.e1rmKg ?? x.weightKg))} inverted={p.metric === "assisted"} />}
                <Icon name="chev" size={18} stroke="#5E5E66" />
              </button>
            );
          })}
        </div>
      )}
    </main>
  );
}
