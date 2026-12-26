// Dates are stored as "day keys" (YYYY-MM-DD strings) for anything that
// happens "on a day" (missions, habits, journal). A plain string avoids
// timezone bugs: the browser sends its own local day, and we compare strings.

const DAY_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const isDayKey = (value) =>
  typeof value === "string" && DAY_KEY_REGEX.test(value);

export const toDayKey = (date = new Date()) => {
  const d = new Date(date);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

// Use the day the client sent (its local date), or fall back to the server's.
export const dayKeyFrom = (value) => (isDayKey(value) ? value : toDayKey());

// Treat a day key as noon UTC so adding days never trips over DST/timezones.
const fromDayKey = (key) => new Date(`${key}T12:00:00Z`);

export const addDays = (key, amount) => {
  const d = fromDayKey(key);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
};

export const daysBetween = (fromKey, toKey) =>
  Math.round((fromDayKey(toKey) - fromDayKey(fromKey)) / 86400000);

// Last `count` day keys ending at `endKey`, oldest first.
export const lastNDays = (endKey, count) =>
  Array.from({ length: count }, (_, i) => addDays(endKey, i - count + 1));

// ---------------------------------------------------------------------------
// Time zones. The daily plan is made at 05:00 in the user's own time zone.
// ---------------------------------------------------------------------------

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export const isValidTimeZone = (tz) => {
  if (typeof tz !== "string" || !tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const partsInZone = (tz, date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: isValidTimeZone(tz) ? tz : DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
};

// "YYYY-MM-DD" for `date` as seen in time zone `tz`.
export const dayKeyInZone = (tz, date = new Date()) => {
  const p = partsInZone(tz, date);
  return `${p.year}-${p.month}-${p.day}`;
};

// 0-23: the current hour in time zone `tz`.
export const hourInZone = (tz, date = new Date()) => Number(partsInZone(tz, date).hour);

// 1 = Monday ... 7 = Sunday for a day key.
export const weekdayOf = (key) => fromDayKey(key).getUTCDay() || 7;

// The wall clock in time zone `tz`: { day: "2026-12-28", weekday: 1, time: "09:45" }.
export const clockInZone = (tz, date = new Date()) => {
  const day = dayKeyInZone(tz, date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: isValidTimeZone(tz) ? tz : DEFAULT_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return { day, weekday: weekdayOf(day), time };
};
