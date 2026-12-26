// Words and levels shared by the calendar and its day pages.
import { fromDayKey } from "./date";

// How a day went, from its percentage: full | good | some | low.
export const levelOf = (percent) => {
  if (percent >= 100) return "full";
  if (percent >= 70) return "good";
  if (percent >= 35) return "some";
  return "low";
};

// "Tue 22 Dec"
export const longDay = (day) =>
  fromDayKey(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

// 95 -> "1h 35m"
export const duration = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, (m || !h) && `${m}m`].filter(Boolean).join(" ");
};

// Marks on the calendar: label <-> stored value.
export const KINDS = { Event: "event", Travel: "travel", Exam: "exam", "Sick / rest": "sick", Custom: "other" };
export const AMOUNTS = { "No time": "none", "A little (15–30 min)": "little", "Half my usual": "half" };
const KIND_LABEL = { event: "Event", travel: "Travel", exam: "Exam", sick: "Rest", other: "Busy" };
// What a mark is called: the user's own words, or its kind.
export const markName = (mark) => mark.label || KIND_LABEL[mark.kind];
export const AMOUNT_LABEL = { none: "No time", little: "A little", half: "Half" };
const AMOUNT_WORDS = { none: "No time for tasks", little: "Only 15 to 30 min free", half: "Half your usual time" };
export const timeWords = (mark) => AMOUNT_WORDS[mark.amount];
export const labelOf = (map, value) => Object.keys(map).find((k) => map[k] === value);
