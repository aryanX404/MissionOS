// What changed between two milestone lists, in words. Milestones are matched
// by milestoneId (new ones have none). The client has the same function
// (client/src/utils/planDiff.js) to show the diff before Apply; keep in step.
//
// list item: { milestoneId?, title, description, items[], estimatedWeeks }
// Returns [{ type: "added" | "removed" | "changed" | "moved", title, detail }]
const same = (a = [], b = []) => a.length === b.length && a.every((x, i) => x === b[i]);

export const planDiff = (before, after) => {
  const out = [];
  const oldById = new Map(before.filter((m) => m.milestoneId).map((m) => [String(m.milestoneId), m]));
  const keptIds = new Set();

  after.forEach((m) => {
    const old = m.milestoneId ? oldById.get(String(m.milestoneId)) : null;
    if (!old) {
      out.push({ type: "added", title: m.title, detail: `${m.estimatedWeeks} wk · ${m.items.join(", ")}` });
      return;
    }
    keptIds.add(String(m.milestoneId));
    const details = [];
    if (old.title !== m.title) details.push(`renamed from "${old.title}"`);
    if (old.estimatedWeeks !== m.estimatedWeeks) details.push(`${old.estimatedWeeks} → ${m.estimatedWeeks} ${m.estimatedWeeks === 1 ? "week" : "weeks"}`);
    if (!same(old.items, m.items)) {
      const added = m.items.filter((i) => !old.items.includes(i));
      const removed = old.items.filter((i) => !m.items.includes(i));
      if (added.length) details.push(`+ ${added.join(", ")}`);
      if (removed.length) details.push(`− ${removed.join(", ")}`);
      if (!added.length && !removed.length) details.push("topics reordered");
    }
    if ((old.description || "") !== (m.description || "")) details.push("new description");
    if (details.length) out.push({ type: "changed", title: m.title, detail: details.join(" · ") });
  });

  before.forEach((m) => {
    if (m.milestoneId && !keptIds.has(String(m.milestoneId))) out.push({ type: "removed", title: m.title, detail: "" });
  });

  const oldOrder = before.filter((m) => keptIds.has(String(m.milestoneId))).map((m) => String(m.milestoneId));
  const newOrder = after.filter((m) => m.milestoneId && keptIds.has(String(m.milestoneId))).map((m) => String(m.milestoneId));
  if (!same(oldOrder, newOrder)) out.push({ type: "moved", title: "Order", detail: "milestones reordered" });

  return out;
};

export const diffInWords = (diff) =>
  diff.map((d) =>
    d.type === "added"
      ? `Added: ${d.title}`
      : d.type === "removed"
        ? `Removed: ${d.title}`
        : d.type === "moved"
          ? "Reordered milestones"
          : `Changed: ${d.title} (${d.detail})`,
  );
