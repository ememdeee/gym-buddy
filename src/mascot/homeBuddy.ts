import { lineFor, type Situation } from "../coach/messages";
import { calendarDaysBetween } from "../coach/recommendDay";

/** From this many days away Buddy says he missed you. */
export const AWAY_DAYS = 5;

export function helloSituation(now: Date, last: Date | null): Situation {
  if (last && calendarDaysBetween(last, now) >= AWAY_DAYS) return "comeback";
  const h = now.getHours();
  if (h >= 3 && h < 11) return "helloMorning";
  if (h >= 11 && h < 15) return "helloNoon";
  if (h >= 15 && h < 18) return "helloAfternoon";
  return "helloNight";
}

/** Opening words on Home. The advice after it comes from the coach. */
export function homeHello(now: Date, last: Date | null): { text: string; away: boolean } {
  const say = helloSituation(now, last);
  return { text: lineFor(`home-${now.getTime()}`, say), away: say === "comeback" };
}
