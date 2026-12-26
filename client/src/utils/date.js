// The server stores days as "YYYY-MM-DD" strings in the user's local time.
// These helpers build and format those strings in the browser.

export const toDayKey = (date = new Date()) => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

export const todayKey = () => toDayKey(new Date());

export const monthKey = (date = new Date()) => toDayKey(date).slice(0, 7);

// Parse a day key as a local date (new Date("2026-12-14") would be UTC).
export const fromDayKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const formatDay = (key, options = { day: "numeric", month: "short" }) =>
  fromDayKey(key).toLocaleDateString("en-GB", options);

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    : "No deadline";

// For <input type="date"> values
export const toInputDate = (value) => (value ? toDayKey(new Date(value)) : "");

export const shortWeekday = (key) =>
  fromDayKey(key).toLocaleDateString("en-GB", { weekday: "short" }).slice(0, 2);

// The Monday of a day's week.
export const mondayOf = (key) => {
  const weekday = fromDayKey(key).getDay() || 7;
  return addDays(key, 1 - weekday);
};

// "2026-12-14" + 1 -> "2026-12-15"
export const addDays = (key, days) => {
  const date = fromDayKey(key);
  date.setDate(date.getDate() + days);
  return toDayKey(date);
};

// "2026-02-30" and "today" are not real days.
export const isRealDay = (key) => /^\d{4}-\d{2}-\d{2}$/.test(key) && toDayKey(fromDayKey(key)) === key;
