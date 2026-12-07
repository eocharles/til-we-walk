import { daysBetween, isSunday, localTime } from "./dates.ts";

type Person = { user_id: string; timezone: string; ceremonyDay: string; snapTimes: string[] };
export type Notice = { user_id: string; kind: "reminder" | "recap"; day: string; title: string; body: string };

/**
 * Called every half hour. Returns who should hear something right now:
 * - 8:30pm their time, only if they have sent nothing today and have not graduated yet
 * - Sunday 7pm group time, the weekly recap
 */
export function dueNotices(people: Person[], groupTz: string, weekHasSnaps: boolean, now: Date): Notice[] {
  const out: Notice[] = [];
  const g = localTime(groupTz, now);
  for (const p of people) {
    const t = localTime(p.timezone, now);
    const left = daysBetween(t.day, p.ceremonyDay);
    const sentToday = p.snapTimes.some((s) => localTime(p.timezone, new Date(s)).day === t.day);
    if (t.hour === 20 && t.minute >= 30 && left >= 0 && !sentToday) {
      out.push({
        user_id: p.user_id, kind: "reminder", day: t.day,
        title: left === 0 ? "It's your day" : `${left} ${left === 1 ? "day" : "days"} to go`,
        body: "Send one snap before today is over.",
      });
    }
    if (weekHasSnaps && isSunday(g.day) && g.hour === 19 && g.minute < 30) {
      out.push({ user_id: p.user_id, kind: "recap", day: g.day, title: "Your week is ready", body: "See the best moments from everyone." });
    }
  }
  return out;
}
