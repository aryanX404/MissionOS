// The week-by-week outline of a milestone: [{ focus, outcome }], one entry per
// week. It comes from the AI with the plan. Where there's none (older goals,
// or topics the user changed), the milestone's topics are spread over its weeks.

const text = (value, max) => String(value ?? "").trim().slice(0, max);

export const cleanWeeks = (list) =>
  (Array.isArray(list) ? list : [])
    .map((w) => ({ focus: text(w?.focus, 80), outcome: text(w?.outcome, 160) }))
    .filter((w) => w.focus)
    .slice(0, 12);

// Topics spread evenly over n weeks. With more weeks than topics, a topic
// takes several weeks; with fewer, a week takes several topics.
const fromTopics = (items, title, n) => {
  const topics = items.length ? items : [title];
  return Array.from({ length: n }, (_, i) => {
    if (topics.length >= n) {
      const mine = topics.slice(Math.floor((i * topics.length) / n), Math.floor(((i + 1) * topics.length) / n));
      return { focus: mine[0], outcome: mine.length > 1 ? `Also cover: ${mine.slice(1).join(", ")}` : "" };
    }
    const at = Math.floor((i * topics.length) / n);
    const again = i > 0 && Math.floor(((i - 1) * topics.length) / n) === at;
    return { focus: topics[at], outcome: again ? "Go one step further than last week" : "" };
  });
};

// Exactly one entry per week of the milestone.
export const outlineFor = ({ title, items = [], estimatedWeeks, weeks }) => {
  const n = Math.max(1, estimatedWeeks || 1);
  const saved = cleanWeeks(weeks);
  if (!saved.length) return fromTopics(items, title, n);
  // A milestone that got longer: its extra weeks are for finishing it.
  const extra = Array.from({ length: Math.max(0, n - saved.length) }, () => ({ focus: `Finish: ${title}`.slice(0, 80), outcome: "" }));
  return [...saved, ...extra].slice(0, n);
};

const same = (a = [], b = []) => a.length === b.length && a.every((x, i) => x === b[i]);
const sameWeeks = (a, b) => same(a.map((w) => `${w.focus}|${w.outcome}`), b.map((w) => `${w.focus}|${w.outcome}`));

// The outline to save for an edited milestone. When its topics changed but the
// outline didn't, the outline may name topics that are gone: drop it.
//   next: { items, weeks? }   old: { items, weeks } or null
export const keepWeeks = (next, old) => {
  const sent = cleanWeeks(next.weeks);
  if (!old) return sent;
  const before = cleanWeeks(old.weeks);
  if (same(next.items, old.items)) return sent.length ? sent : before;
  return sameWeeks(sent, before) ? [] : sent;
};
