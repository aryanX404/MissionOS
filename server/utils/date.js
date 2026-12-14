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
