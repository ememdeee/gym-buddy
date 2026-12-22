import { useEffect, useMemo, useState, type ReactNode } from "react";
import { shortDate } from "../app/format";
import { go } from "../app/router";
import { useAppData } from "../app/useData";
import { deloadStatus } from "../coach/deload";
import { dayHistory } from "../coach/history";
import { fmtKg } from "../coach/progression";
import { addWeeks, weekFromKey, weekKey, weeklyReview, type WeeklyReview } from "../coach/weekly";
import { weekStart } from "../coach/recommendDay";
import { Buddy, type BuddyMood } from "../components/Buddy";
import { CheckinCard } from "../components/CheckinCard";
import { Icon } from "../components/Icon";
import { MUSCLE_LABEL } from "../data/muscles";
import { DAY_TITLE } from "../data/routines";
import { EXERCISES } from "../data/exercises";
import { checkinId, saveSettings } from "../db/db";
import { setText } from "./ExerciseProgress";

const name = (id: string) => EXERCISES[id]?.name ?? id;

function headline(r: WeeklyReview): { mood: BuddyMood; text: string } {
  const n = r.sessions.length;
  if (r.running) return { mood: "ready", text: n ? `Minggu ini masih jalan. Sejauh ini sudah ${n} sesi!` : "Minggu ini masih jalan. Belum ada sesi, yuk mulai!" };
  if (!n) return { mood: "rest", text: "Minggu ini kosong. Nggak apa-apa, istirahat juga perlu." };
  if (r.firstWeek) return { mood: "celebrate", text: `Minggu pertama beres, ${n} sesi! Ini jadi patokan awal kita.` };
  if (r.records.length) return { mood: "celebrate", text: `${n} sesi dan ${r.records.length} rekor baru. Mantap!` };
  if (r.gains.length) return { mood: "cheer", text: `${n} sesi, dan ${r.gains.length} latihan naik. Bagus!` };
  return { mood: "wave", text: `${n} sesi selesai. Konsisten itu yang paling penting.` };
}

export function WeekReview({ week }: { week?: string }) {
  const data = useAppData();
  const now = useMemo(() => new Date(), []);
  const thisWeek = weekStart(now);
  const lastKey = weekKey(addWeeks(thisWeek, -1));
  const asked = weekFromKey(week) ?? addWeeks(thisWeek, -1);
  const start = asked > thisWeek ? thisWeek : asked;
  const key = weekKey(start);

  // Opening last week's review is what makes Home stop announcing it.
  const seen = data?.settings.lastReviewWeek;
  useEffect(() => {
    if (data && key === lastKey && (seen ?? "") < key) void saveSettings({ lastReviewWeek: key });
  }, [data, key, lastKey, seen]);

  const view = useMemo(() => {
    if (!data) return null;
    const hist = dayHistory(data.sessions, data.logs);
    const first = hist.length ? weekStart(new Date(Math.min(...hist.map((h) => h.at.getTime())))) : thisWeek;
    const checkin = data.checkins.find((c) => c.id === checkinId(key)) ?? null;
    const r = weeklyReview(data.sessions, data.logs, start, now, checkin, undefined, deloadStatus(data.sessions, data.logs, data.settings, now));
    return { r, first, checkin };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, key]);

  if (!data || !view) return <div className="screen" />;
  const { r, first, checkin } = view;
  const head = headline(r);
  const move = (n: number) => go(`history/week/${weekKey(addWeeks(start, n))}`, true);
  const scale = Math.max(...r.muscles.map((m) => Math.max(m.sets, m.target)), 1) * 1.05;
  const trained = r.sessions.length > 0 || r.workSets > 0;
  // A record is already listed, no need to say it twice.
  const gains = r.gains.filter((g) => !r.records.some((x) => x.exerciseId === g.exerciseId));
  const quiet = !r.records.length && !r.gains.length && !r.stuck.length;

  return (
    <main className="screen">
      <div className="row">
        <button className="iconbtn" aria-label="Kembali" onClick={() => go("history")}><Icon name="back" /></button>
        <div className="title grow">Review mingguan</div>
      </div>
      <div className="between">
        <button className="iconbtn" aria-label="Minggu sebelumnya" disabled={start <= first} style={{ opacity: start <= first ? 0.3 : 1 }} onClick={() => move(-1)}><Icon name="back" /></button>
        <div className="h2">{shortDate(start)} – {shortDate(new Date(r.end.getFullYear(), r.end.getMonth(), r.end.getDate() - 1))}</div>
        <button className="iconbtn" aria-label="Minggu berikutnya" disabled={start >= thisWeek} style={{ opacity: start >= thisWeek ? 0.3 : 1 }} onClick={() => move(1)}><Icon name="chev" /></button>
      </div>

      <div className="col" style={{ alignItems: "center", gap: 6 }}>
        <div className="bubble">{head.text}</div>
        <Buddy mood={head.mood} size={120} />
      </div>

      {r.tip && key === lastKey && (
        <div className="card tip">
          <div className="label">Satu saran buat minggu ini</div>
          <div className="bold strong" style={{ marginTop: 4 }}>{r.tip.text}</div>
        </div>
      )}

      {trained && (
        <div className="row">
          <Stat value={String(r.sessions.length)} label="sesi" />
          <Stat value={String(r.workSets)} label="set" />
          <Stat value={fmtKg(r.volumeKg)} label="kg volume" />
        </div>
      )}
      {r.sessions.length > 0 && <div className="small muted center">{r.sessions.map((s) => DAY_TITLE[s.dayType]).join(" · ")}</div>}

      {trained && (
        <div className="card col">
          <div className="h2">Set per otot</div>
          {r.muscles.map((m) => (
            <div className="muscle" key={m.muscle} role="img" aria-label={`${MUSCLE_LABEL[m.muscle]}: ${fmtKg(m.sets)} dari target ${fmtKg(m.target)} set`}>
              <span>{MUSCLE_LABEL[m.muscle]}</span>
              <div className="track">
                <div className={m.sets >= m.target ? "done" : ""} style={{ width: `${(m.sets / scale) * 100}%` }} />
                <i style={{ left: `${(m.target / scale) * 100}%` }} />
              </div>
              <span className="n">{fmtKg(m.sets)}/{fmtKg(m.target)}</span>
            </div>
          ))}
          <div className="tiny muted">Garis kuning = target seminggu. Otot pembantu dihitung setengah set.</div>
        </div>
      )}

      {trained && (
        <div className="card col">
          {r.records.length > 0 && (
            <Group title="Rekor baru" icon="trophy">
              {r.records.map((x) => <Line key={x.exerciseId} id={x.exerciseId} detail={setText(x.metric, x.point.best ?? x.point)} />)}
            </Group>
          )}
          {gains.length > 0 && (
            <Group title={r.records.length ? "Naik juga" : "Yang naik"} icon="up">
              {gains.map((x) => <Line key={x.exerciseId} id={x.exerciseId} detail={`${setText(x.metric, x.from)} → ${setText(x.metric, x.to)}`} />)}
            </Group>
          )}
          {r.stuck.length > 0 && (
            <Group title="Yang mentok" icon="alert">
              {r.stuck.map((id) => <Line key={id} id={id} detail="3 sesi terakhir belum lewat hasil sebelumnya" />)}
            </Group>
          )}
          {quiet && <div className="small muted">{r.firstWeek ? "Belum ada pembanding. Rekor dan kenaikan mulai kelihatan setelah latihan yang sama diulang." : "Belum ada rekor atau kenaikan minggu ini."}</div>}
          {!r.stuckKnown && <div className="small muted">Datanya belum cukup untuk tahu mana yang mentok. Butuh minimal 4 sesi di latihan yang sama.</div>}
        </div>
      )}

      {(key === lastKey || checkin) && <CheckinCard key={key} week={key} checkins={data.checkins} skipped={data.settings.checkinSkippedWeek === key} />}
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="card grow center">
      <div className="h2 tabnum">{value}</div>
      <div className="tiny bold muted">{label}</div>
    </div>
  );
}

const SHORT_LIST = 4;

function Group({ title, icon, children }: { title: string; icon: string; children: ReactNode[] }) {
  const [all, setAll] = useState(false);
  const hidden = children.length - SHORT_LIST;
  return (
    <div>
      <div className="row h2"><Icon name={icon} size={18} />{title}</div>
      <div className="list">{all ? children : children.slice(0, SHORT_LIST)}</div>
      {!all && hidden > 0 && <button className="linkbtn" onClick={() => setAll(true)}>Lihat {hidden} lagi</button>}
    </div>
  );
}

function Line({ id, detail }: { id: string; detail: string }) {
  return (
    <button className="item plain" onClick={() => go(`history/exercise/${id}`)}>
      <div className="grow">
        <div className="bold strong">{name(id)}</div>
        <div className="small muted tabnum">{detail}</div>
      </div>
      <Icon name="chev" size={18} stroke="#5E5E66" />
    </button>
  );
}
