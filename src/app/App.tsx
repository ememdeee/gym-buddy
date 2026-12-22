import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getSettings } from "../db/db";
import { Icon } from "../components/Icon";
import { go, useHashRoute } from "./router";
import { Home } from "../screens/Home";
import { Preview } from "../screens/Preview";
import { SessionScreen } from "../screens/Session";
import { History } from "../screens/History";
import { SessionDetail } from "../screens/SessionDetail";
import { ExerciseProgress } from "../screens/ExerciseProgress";
import { WeekReview } from "../screens/WeekReview";
import { SettingsScreen } from "../screens/Settings";
import type { DayType } from "../data/types";
import { useAppUpdate } from "../platform/updates";
import { configureSound } from "../platform/audio";

export function App() {
  const route = useHashRoute();
  const [top, id, sub] = route;
  const inSession = top === "session" || top === "preview";

  const active = useLiveQuery(async () => (await db.sessions.where("status").equals("in_progress").first()) ?? null, [], "loading" as const);
  const [autoResumed, setAutoResumed] = useState(false);

  // If the app was closed mid-session (recently), go straight back to it.
  useEffect(() => {
    if (autoResumed || active === "loading") return;
    setAutoResumed(true);
    if (active && !top && Date.now() - new Date(active.startedAt).getTime() < 6 * 3_600_000) go(`session/${active.id}`, true);
  }, [active, autoResumed, top]);

  // One place keeps the sound engine in step with the saved settings.
  const settings = useLiveQuery(getSettings, []);
  useEffect(() => {
    if (settings) configureSound(settings);
  }, [settings]);

  const update = useAppUpdate();
  // Never interrupt a workout: no update notice while a session is running.
  const sessionRunning = inSession || (active !== "loading" && !!active);

  let screen;
  if (top === "preview" && id) screen = <Preview day={id as DayType} />;
  else if (top === "session" && id) screen = <SessionScreen id={id} />;
  else if (top === "history" && id === "exercises") screen = <History tab="exercises" />;
  else if (top === "history" && id === "exercise" && sub) screen = <ExerciseProgress key={sub} id={sub} />;
  else if (top === "history" && id === "week") screen = <WeekReview week={sub} />;
  else if (top === "history" && id) screen = <SessionDetail id={id} />;
  else if (top === "history") screen = <History />;
  else if (top === "settings") screen = <SettingsScreen update={update} />;
  else screen = <Home />;

  const tab = top === "history" ? "history" : top === "settings" ? "settings" : "home";

  return (
    <div className="app">
      {update.showNotice && !sessionRunning && (
        <div className="toast" role="status">
          <div>
            <div>Versi baru Gym Buddy tersedia</div>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>Datamu tetap aman.</div>
          </div>
          <div className="row">
            <button className="btn sm yellow" style={{ marginBottom: 0, boxShadow: "none" }} onClick={update.applyUpdate}>Update</button>
            <button className="btn sm ghost" style={{ color: "#fff" }} onClick={update.remindLater}>Nanti</button>
          </div>
        </div>
      )}
      {update.justUpdated && !inSession && (
        <div className="toast" role="status">
          <span>Gym Buddy sudah diperbarui ke versi {update.justUpdated}.</span>
          <button className="btn sm ghost" style={{ color: "#fff" }} onClick={update.dismissJustUpdated}>Oke</button>
        </div>
      )}
      {screen}
      {!inSession && (
        <nav className="tabbar" aria-label="Navigasi">
          <button className={`tab ${tab === "home" ? "active" : ""}`} onClick={() => go("")}>
            <Icon name="home" />
            Home
          </button>
          <button className={`tab ${tab === "history" ? "active" : ""}`} onClick={() => go("history")}>
            <Icon name="history" />
            Riwayat
          </button>
          <button className={`tab ${tab === "settings" ? "active" : ""}`} onClick={() => go("settings")}>
            <Icon name="settings" />
            Pengaturan
          </button>
        </nav>
      )}
    </div>
  );
}
