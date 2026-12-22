// 9:00 AM on a business's own clock. The zone names carry the daylight saving rules (the runtime's own time zone data),
// so a time worked out for a zone is right in summer and winter without anyone changing it. No libraries.

export const validZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

const fmt = (zone: string) => new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const parts = (zone: string, at: Date) => {
  const o = Object.fromEntries(fmt(zone).formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return { y: o.year, m: o.month, d: o.day, h: o.hour, mi: o.minute, s: o.second };
};
/** The zone's offset from UTC at that moment, in ms, with daylight saving applied. */
const offset = (zone: string, at: Date) => {
  const p = parts(zone, at);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(at.getTime() / 1000) * 1000;
};
/** The instant at which the wall clock of `zone` reads this date and time. */
function zoned(zone: string, y: number, m: number, d: number, h: number, mi = 0) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = new Date(guess - offset(zone, new Date(guess)));
  return new Date(guess - offset(zone, first));
}
const addDays = (y: number, m: number, d: number, n: number) => {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};

/** 9:00 AM on a calendar day ("YYYY-MM-DD") of the business's own clock. */
export function nineOnDate(zone: string, date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return zoned(zone, y, m, d, 9);
}
/** The next 9:00 AM there that is at least 5 minutes away. */
export function nextNine(zone: string, from = new Date()) {
  const p = parts(zone, from);
  const today = zoned(zone, p.y, p.m, p.d, 9);
  if (today.getTime() > from.getTime() + 5 * 60_000) return today;
  const t = addDays(p.y, p.m, p.d, 1);
  return zoned(zone, t.y, t.m, t.d, 9);
}
/** 9:00 AM there, this many calendar days after `from` by their calendar (daylight saving shifts included). */
export function nineAfterDays(zone: string, days: number, from = new Date()) {
  const p = parts(zone, from);
  const t = addDays(p.y, p.m, p.d, days);
  return zoned(zone, t.y, t.m, t.d, 9);
}
/** The day of `at` on the business's calendar, "YYYY-MM-DD". */
export function dayIn(zone: string, at: Date) {
  const p = parts(zone, at);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}
