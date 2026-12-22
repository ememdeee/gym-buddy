import { useLiveQuery } from "dexie-react-hooks";
import { db, DEFAULT_SETTINGS } from "../db/db";
import type { BodyCheckin, Session, SetLog, Settings } from "../db/types";

export interface AppData {
  settings: Settings;
  sessions: Session[];
  logs: SetLog[];
  /** Oldest first. */
  checkins: BodyCheckin[];
}

/** Everything, live. Data is small (years of training are a few MB). */
export function useAppData(): AppData | undefined {
  return useLiveQuery(async () => {
    const [s, sessions, logs, checkins] = await Promise.all([
      db.settings.get("singleton"),
      db.sessions.orderBy("startedAt").toArray(),
      db.setLogs.toArray(),
      db.bodyCheckins.orderBy("date").toArray(),
    ]);
    return { settings: { ...DEFAULT_SETTINGS, ...s }, sessions, logs, checkins };
  }, []);
}
