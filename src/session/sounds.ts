import type { Session } from "../db/types";
import type { SetResult } from "../mascot/sessionBuddy";
import type { SoundEvent } from "../platform/sounds";

/** One sound per saved set, the most special one. After pain nothing sounds festive. */
export function savedSetSound(o: { result: SetResult; exerciseDone: boolean; pain: boolean }): SoundEvent {
  if (o.pain) return "saved";
  if (o.result === "record") return "record";
  return o.exerciseDone ? "exerciseDone" : "saved";
}

/** Same rule as the confetti on the summary: only a completed session without pain. */
export function finishedSound(s: Session, pain: boolean): SoundEvent | null {
  return s.status === "completed" && !pain ? "sessionDone" : null;
}
