// Timetable and attendance maths for the College page.
import { addDays, formatDay, fromDayKey, toDayKey } from "./date";

export const COLLEGE_KEY = "college";
export const TARGETS = [60, 65, 70, 75, 80, 85, 90];
export const DAYS = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 7, short: "Sun", long: "Sunday" },
];

export const EXAMS = [
  { value: "quiz1", label: "Quiz 1" },
  { value: "quiz2", label: "Quiz 2" },
  { value: "midsem", label: "Mid-sem" },
  { value: "endsem", label: "End-sem" },
];

// Grade points on the 10-point scale.
export const GRADES = [
  { value: "O", points: 10 },
  { value: "A+", points: 10 },
  { value: "A", points: 9 },
  { value: "B+", points: 8 },
  { value: "B", points: 7 },
  { value: "C+", points: 6 },
  { value: "C", points: 5 },
  { value: "D+", points: 4 },
  { value: "D", points: 3 },
];
const POINTS = new Map(GRADES.map((g) => [g.value, g.points]));

// SPI = sum of (credits x grade points) / sum of credits, over the subjects
// that have a grade so far. null until one with credits has.
export const spiOf = (subjects) => {
  const graded = subjects.filter((s) => POINTS.has(s.grade));
  const credits = graded.reduce((sum, s) => sum + s.credits, 0);
  const points = graded.reduce((sum, s) => sum + s.credits * POINTS.get(s.grade), 0);
  return { spi: credits ? points / credits : null, credits, graded: graded.length };
};

// About how long each exam takes, in minutes. Only the start is saved; this
// tells when it's over.
const EXAM_MINUTES = { quiz1: 60, quiz2: 60, midsem: 120, endsem: 180 };
export const examLabel = (kind) => EXAMS.find((e) => e.value === kind)?.label;

// How many days ahead the reminder at the top of Classes appears. Not sooner:
// an exam a month away is only stress.
const EXAM_NOTICE = { quiz1: 3, quiz2: 3, midsem: 6, endsem: 6 };
export const isExamSoon = ({ kind, day }, today) => day >= today && daysUntil(day, today) <= EXAM_NOTICE[kind];

// Subjects with a date first, in time order, then the others.
export const byExamDate = (subjects, exams) => {
  const examOf = new Map(exams.map((e) => [e.subject, e]));
  const key = (s) => `${examOf.get(s._id).day}${examOf.get(s._id).time || "99"}`;
  return [
    ...subjects.filter((s) => examOf.has(s._id)).sort((a, b) => key(a).localeCompare(key(b))),
    ...subjects.filter((s) => !examOf.has(s._id)),
  ];
};

// Is the day inside the semester? Always, until its dates are set.
export const inTerm = ({ start, end }, day) => (!start || day >= start) && (!end || day <= end);

// What the pages use. Attendance counts only marks inside the semester dates;
// the others stay saved. (Copies kept offline by older versions have no
// exams or dates yet.)
export const prepareCollege = (data) => {
  const { college = "", exams = [], terms = [], start = "", end = "" } = data;
  return { ...data, college, exams, terms, start, end, marks: data.marks.filter((m) => inTerm({ start, end }, m.day)) };
};

// "5 Jan – 30 Apr 2027"
export const termText = ({ start, end }) =>
  start && end
    ? `${formatDay(start)} – ${formatDay(end, { day: "numeric", month: "short", year: "numeric" })}`
    : "";

export const daysUntil = (day, today) => Math.round((fromDayKey(day) - fromDayKey(today)) / 86400000);

// "Today", "Tomorrow", "In 12 days", "Done"
export const countdown = (day, today) => {
  const days = daysUntil(day, today);
  if (days < 0) return "Done";
  return ["Today", "Tomorrow"][days] || `In ${days} days`;
};

export const isStudent = (user) => ["student", "both"].includes(user?.profile?.role);

// 1 = Monday ... 7 = Sunday
export const weekdayOf = (key) => fromDayKey(key).getDay() || 7;
export const mondayOf = (key) => addDays(key, 1 - weekdayOf(key));

export const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// "45 min", "2 h", "2 h 5 min"
export const duration = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(" ");
};

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : word.endsWith("s") ? "es" : "s"}`;

const percent = (present, held) => Math.round((present / held) * 100);

// Where a subject stands against the target:
//   canMiss: classes you can still skip and stay on or above it
//   mustAttend: classes in a row needed to get back to it
// Whole numbers only, so 75% of 4 classes is exactly 3.
export const attendanceOf = (marks, target) => {
  const present = marks.filter((m) => m.status === "present").length;
  const held = marks.filter((m) => m.status !== "cancelled").length;
  if (!held) return { present, held, percent: null, state: "none", canMiss: 0, mustAttend: 0 };
  const gap = target * held - 100 * present; // above 0: below the target
  if (gap > 0) {
    return { present, held, percent: percent(present, held), state: "low", canMiss: 0, mustAttend: Math.ceil(gap / (100 - target)) };
  }
  const canMiss = Math.floor(-gap / target);
  return { present, held, percent: percent(present, held), state: canMiss ? "safe" : "edge", canMiss, mustAttend: 0 };
};

// "Skipping this one" preview: the percentage after one more absence, or null
// while that still keeps the target.
export const afterMissing = ({ present, held }, target) =>
  !held || 100 * present >= target * (held + 1) ? null : percent(present, held + 1);

// The classes of one day with their marks. Marks of classes that have since
// moved or left the timetable are kept, with the time they had.
export const classesOn = ({ slots, marks, start, end }, day) => {
  if (!inTerm({ start, end }, day)) return [];
  const weekday = weekdayOf(day);
  const today = marks.filter((m) => m.day === day);
  const markOf = new Map(today.map((m) => [m.slot, m]));
  const listed = slots.filter((s) => s.day === weekday).map((s) => ({ ...s, status: markOf.get(s._id)?.status || null }));
  const ids = new Set(listed.map((s) => s._id));
  const past = today.filter((m) => !ids.has(m.slot)).map((m) => ({ ...m, _id: m.slot }));
  return [...listed, ...past].sort((a, b) => a.start.localeCompare(b.start));
};

// What's on that day: classes and exams in time order (an exam without a time
// first). What's over moves to the end, and there the classes still waiting for
// a mark come before the marked ones.
export const agendaOn = (college, day, now) => {
  const today = toDayKey(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const isOver = (end) => day < today || (day === today && minute >= end);
  const classes = classesOn(college, day).map((slot) => ({ slot, start: slot.start, over: isOver(toMinutes(slot.end)) }));
  const exams = college.exams
    .filter((e) => e.day === day)
    .map((exam) => ({ exam, start: exam.time, over: isOver(exam.time ? toMinutes(exam.time) + EXAM_MINUTES[exam.kind] : 24 * 60) }));
  const rank = (item) => (!item.over ? 0 : item.slot && !item.slot.status ? 1 : 2);
  return [...exams, ...classes].sort((a, b) => rank(a) - rank(b) || a.start.localeCompare(b.start));
};

// The next class from now on, up to a week ahead: { slot, day } or null.
export const nextClass = (college, now = new Date()) => {
  const today = toDayKey(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i <= 7; i++) {
    const day = addDays(today, i);
    const slot = classesOn(college, day).find((s) => s.status !== "cancelled" && (i > 0 || toMinutes(s.start) > minute));
    if (slot) return { slot, day };
  }
  return null;
};

// The days a timetable shows: weekends only when there's a class then.
export const daysShown = (slots) => DAYS.filter((d) => d.value <= 5 || slots.some((s) => s.day === d.value));

// Where a phone opens the timetable: today, or Monday when today isn't in it.
export const firstDayShown = (slots, now) => {
  const today = now.getDay() || 7;
  return daysShown(slots).some((d) => d.value === today) ? today : 1;
};
