import { useMemo, useRef, useState } from "react";
import { useAppData } from "../app/useData";
import { go } from "../app/router";
import { Buddy } from "../components/Buddy";
import { SaysText, useChatter } from "../mascot/BuddySays";
import { lineFor } from "../coach/messages";
import { Icon } from "../components/Icon";
import { Switch } from "../components/ui";
import { buildPlan, estimateMinutes, weightLabel } from "../coach/plan";
import { isDeload } from "../coach/deload";
import { computeStates, trainingHistory } from "../coach/history";
import { recommendDay } from "../coach/recommendDay";
import { applyBonus, bonusSets } from "../coach/volume";
import { getExercise } from "../data/exercises";
import { MUSCLE_LABEL } from "../data/muscles";
import { DAY_TITLE, ROUTINES } from "../data/routines";
import type { DayType } from "../data/types";
import { createSession } from "../session/actions";
import { setSoundEnabled, unlockAudio } from "../platform/audio";
import { keepScreenOn } from "../platform/wakeLock";

export function Preview({ day }: { day: DayType }) {
  const data = useAppData();
  const [short, setShort] = useState(false);
  const [bonusOn, setBonusOn] = useState(true);
  const [starting, setStarting] = useState(false);
  const now = useMemo(() => new Date(), []);

  const view = useMemo(() => {
    if (!data || !ROUTINES[day]) return null;
    const states = computeStates(data.sessions.filter((s) => s.status !== "in_progress"), data.logs);
    const history = trainingHistory(data.sessions, data.logs);
    const deload = isDeload(data.settings, now);
    const base = buildPlan(day, short ? "short" : "normal", data.settings, states, now, deload);
    const bonus = short || deload ? [] : bonusSets(base, history, now);
    const plan = bonusOn ? applyBonus(base, bonus) : base;
    const rec = recommendDay(history, now, { order: data.settings.dayPriority, resetGapDays: data.settings.resetGapDays });
    return { plan, rec, bonus, deload };
  }, [data, day, short, bonusOn, now]);

  // Buddy comments on opening the screen and on each flip of "Waktu mepet".
  const flips = useRef(0);
  const { text: buddyText, play } = useChatter(lineFor(`preview-${now.getTime()}-${flips.current}`, flips.current === 0 ? "preview" : short ? "previewShort" : "previewFull"));

  if (!data || !view) return <div className="screen" />;
  const { plan, rec, bonus, deload } = view;
  const bonusMuscles = [...new Set(bonus.map((b) => MUSCLE_LABEL[b.muscle]))].join(", ");
  const sets = plan.reduce((n, p) => n + p.sets, 0);
  const ups = plan.filter((p) => p.trend === "up");
  const news = plan.filter((p) => p.trend === "new").length;
  const mins = estimateMinutes(plan);

  let line = `${plan.length} latihan, sekitar ${mins} menit.`;
  if (ups.length) line += ` ${getExercise(ups[0].exerciseId).name.replace(/^Barbell /, "")} naik hari ini!`;
  else if (news === plan.length) line += " Semua latihan baru, isi beban yang terasa pas ya.";

  const start = async () => {
    if (starting) return;
    setStarting(true);
    setSoundEnabled(data.settings.soundOn);
    unlockAudio(data.settings.beepOverMusic);
    if (data.settings.keepScreenOn) void keepScreenOn(true);
    const s = await createSession(day, rec.dayType, short ? "short" : "normal", plan, deload);
    go(`session/${s.id}`, true);
  };

  return (
    <main className="screen withbar">
      <div className="between">
        <button className="iconbtn" aria-label="Kembali" onClick={() => go("")}>
          <Icon name="back" />
        </button>
        <div className="row">
          {deload && <span className="pill">Minggu ringan</span>}
          {day === rec.dayType && !rec.rest && <span className="pill yellow">Saran Coach</span>}
        </div>
      </div>

      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="grow col" style={{ gap: 6 }}>
          <div className="title">{DAY_TITLE[day]}</div>
          <div className="muted bold small">{line}</div>
          <SaysText text={buddyText} />
        </div>
        <Buddy mood="ready" size={96} label="Buddy siap" react={flips.current ? (short ? "up" : "nod") : undefined} reactKey={flips.current || undefined} onPlay={play} />
      </div>

      <div className="row">
        <div className="card grow center"><div className="h2 tabnum">{sets}</div><div className="tiny muted bold">set total</div></div>
        <div className="card grow center"><div className="h2 tabnum">± {mins}</div><div className="tiny muted bold">menit</div></div>
        <div className="card grow center"><div className="h2 tabnum">{ups.length}</div><div className="tiny muted bold">beban naik</div></div>
      </div>

      {deload && <div className="card tip small bold strong">Set setengahnya, beban sekitar 90%. Stop saat masih sisa 3+ rep. Progres bebanmu tetap aman.</div>}

      <div className="card between">
        <div>
          <div className="bold strong">Waktu mepet</div>
          <div className="small muted">± 35 menit: 4 latihan utama, set dan istirahat dikurangi</div>
        </div>
        <Switch on={short} onChange={(v) => {
          flips.current += 1;
          setShort(v);
        }} label="Waktu mepet" />
      </div>

      {bonus.length > 0 && (
        <div className="card between">
          <div>
            <div className="bold strong">Set bonus +{bonus.length}</div>
            <div className="small muted">Set mingguan masih kurang: {bonusMuscles}</div>
          </div>
          <Switch on={bonusOn} onChange={setBonusOn} label="Set bonus" />
        </div>
      )}

      <div className="card list">
        {plan.map((p, i) => {
          const ex = getExercise(p.exerciseId);
          return (
            <div className="item" key={`${p.exerciseId}-${i}`}>
              <div className="num">{i + 1}</div>
              <div className="grow">
                <div className="bold strong">{ex.name}</div>
                <div className="small muted">
                  {p.sets} × {p.repMin}–{p.repMax} · {weightLabel(p.recommendedKg, ex)}
                  {p.bonusSets ? ` · +${p.bonusSets} set bonus` : ""}
                </div>
              </div>
              {p.trend === "up" && <span className="trend up"><Icon name="up" size={12} />naik</span>}
              {p.trend === "same" && <span className="trend">tetap</span>}
              {p.trend === "down" && <span className="trend"><Icon name="down" size={12} />turun</span>}
              {p.trend === "new" && <span className="trend">baru</span>}
            </div>
          );
        })}
      </div>

      <div className="actionbar">
        <button className="btn primary block" disabled={starting} onClick={start}>
          <Icon name="play" size={20} fill="#fff" stroke="#fff" />
          Mulai Latihan
        </button>
      </div>
    </main>
  );
}
