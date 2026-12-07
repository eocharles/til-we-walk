// Days are plain "YYYY-MM-DD" strings, so no timezone can shift them by accident.
const DAY = 86_400_000;
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: string, n: number) => new Date(utc(day) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);

/** Calendar day and clock time in a timezone. */
export function localTime(tz: string, now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour), minute: Number(parts.minute), second: Number(parts.second),
  };
}

/** "13:22:10" left until midnight. */
export function untilMidnight(tz: string, now: Date) {
  const t = localTime(tz, now);
  const left = 86_400 - (t.hour * 3600 + t.minute * 60 + t.second);
  return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map((n) => String(n).padStart(2, "0")).join(":");
}

export function countdownLabel(taken: string, ceremony: string) {
  const n = daysBetween(taken, ceremony);
  if (n === 0) return "Graduation day";
  const count = Math.abs(n).toLocaleString("en");
  return `${count} ${Math.abs(n) === 1 ? "day" : "days"} ${n > 0 ? "to go" : "after"}`;
}

export const formatDay = (day: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en-CA", { ...opts, timeZone: "UTC" }).format(utc(day));

/** Monday of that week. */
export const weekStart = (day: string) => addDays(day, -((new Date(utc(day)).getUTCDay() + 6) % 7));
export const isSunday = (day: string) => new Date(utc(day)).getUTCDay() === 0;
