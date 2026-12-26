// A goal's plan: setup (steps 2-6), locking, and every later change.
//
// Stability rule: once a plan is locked, milestones change only through
// applyPlan (the user tapped Apply on a diff). Each change saves a
// PlanVersion snapshot, so it can be undone or restored from Plan history.

import { loadMarks, lostHours } from "./availabilityService.js";
import mongoose from "mongoose";
import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import WeekPlan from "../models/WeekPlan.js";
import PlanVersion from "../models/PlanVersion.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";
import { weekStart } from "./habitStats.js";
import { planDiff, diffInWords } from "../utils/planDiff.js";
import { countDoneTasks, syncGoalProgress, targetForPhase } from "./progressService.js";
import { cleanWeeks, keepWeeks } from "./weekOutline.js";
import { estimateHours, levelQuestions as askLevel, planWeeks, proposeMilestones, smartQuestions as askSmart } from "../ai/goalPlanning.js";
import { httpError } from "../middlewares/errorMiddleware.js";

// Share of planned time people really manage: feasibility counts on this.
const FOLLOW_THROUGH = 0.8;

const text = (value, max) => String(value ?? "").trim().slice(0, max);

// A milestone list from the client (or a snapshot), checked and trimmed.
export const cleanMilestones = (list) => {
  if (!Array.isArray(list) || list.length === 0) throw httpError(400, "The plan needs at least one milestone.");
  if (list.length > 12) throw httpError(400, "At most 12 milestones.");
  return list.map((m, i) => {
    const title = text(m.title, 80);
    if (!title) throw httpError(400, `Milestone ${i + 1} needs a title.`);
    const items = (Array.isArray(m.items) ? m.items : []).map((x) => text(x, 80)).filter(Boolean).slice(0, 8);
    return {
      milestoneId: mongoose.isValidObjectId(m.milestoneId) ? String(m.milestoneId) : null,
      key: text(m.key, 40) || undefined,
      title,
      description: text(m.description, 240),
      items,
      estimatedWeeks: Math.min(12, Math.max(1, Math.round(Number(m.estimatedWeeks) || 2))),
      weeks: cleanWeeks(m.weeks),
      userEdited: Boolean(m.userEdited),
    };
  });
};

const weeksOf = (doc) => doc.estimatedWeeks || Math.max(1, Math.round((doc.durationDays || 14) / 7));

// The locked plan's milestones as a list (the shape cleanMilestones returns).
export const currentList = async (goalId) => {
  const docs = await Roadmap.find({ goal: goalId }).sort({ order: 1 }).lean();
  return docs.map((d) => ({
    milestoneId: String(d._id),
    title: d.title,
    description: d.description || "",
    items: d.focus || [],
    itemsKnown: d.itemsKnown || [],
    estimatedWeeks: weeksOf(d),
    weeks: cleanWeeks(d.weeks),
    status: d.status,
    startDate: d.startDate,
    endDate: d.endDate,
    userEdited: Boolean(d.userEdited),
  }));
};

// Write `list` as the goal's milestones: kept ones are updated in place (same
// id, so weeks and history still point at them), new ones are created, and
// missing ones removed. Dates run on from the first unfinished milestone.
const writeMilestones = async (goal, list, day) => {
  const existing = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });
  const byId = new Map(existing.map((d) => [String(d._id), d]));
  const keep = new Set(list.map((m) => m.milestoneId).filter((id) => id && byId.has(id)));

  const removed = existing.filter((d) => !keep.has(String(d._id))).map((d) => d._id);
  if (removed.length) await Roadmap.deleteMany({ _id: { $in: removed } });

  // Each milestone's share of the hours (the deadline check uses these, so
  // it needs no AI estimate): the goal's estimate split by weeks, or the
  // weeks at the user's hours a day.
  const totalWeeks = list.reduce((sum, m) => sum + m.estimatedWeeks, 0) || 1;
  const hoursFor = (m) =>
    goal.feasibility?.totalHours
      ? Math.max(1, Math.round((goal.feasibility.totalHours * m.estimatedWeeks) / totalWeeks))
      : Math.max(1, Math.round(m.estimatedWeeks * 7 * (goal.estimatedDailyHours || 1) * FOLLOW_THROUGH));

  const active = existing.find((d) => keep.has(String(d._id)) && d.status === "active");
  let cursor = active?.startDate && active.startDate <= day ? active.startDate : weekStart(day);

  // Dates are worked out in order; the saves then run together.
  const docs = [];
  for (const [i, m] of list.entries()) {
    const doc = (m.milestoneId && byId.get(m.milestoneId)) || new Roadmap({ goal: goal._id, user: goal.user, status: "pending" });
    docs.push(doc);
    const days = m.estimatedWeeks * 7;
    const known = (doc.itemsKnown || []).filter((x) => m.items.includes(x));
    const base = targetForPhase({ durationDays: days });
    const weeks = keepWeeks(m, doc.isNew ? null : { items: [...doc.focus], weeks: doc.weeks });

    doc.set({
      phaseNumber: i + 1,
      order: i + 1,
      title: m.title,
      description: m.description,
      focus: m.items,
      itemsKnown: known,
      itemsDone: (doc.itemsDone || []).filter((x) => m.items.includes(x)),
      estimatedWeeks: m.estimatedWeeks,
      weeks,
      estimatedHours: hoursFor(m),
      durationDays: days,
      baseTargetTasks: base,
      targetTasks: m.items.length ? Math.round(base * (1 - known.length / m.items.length)) : base,
      userEdited: doc.userEdited || m.userEdited,
    });

    if (doc.status === "completed" && doc.startDate && doc.endDate) {
      if (doc.endDate >= cursor) cursor = addDays(doc.endDate, 1);
    } else {
      doc.startDate = cursor;
      doc.endDate = addDays(cursor, days - 1);
      cursor = addDays(doc.endDate, 1);
    }
  }
  await Promise.all(docs.map((doc) => doc.save()));
};

const snapshot = async (goal, { reason, changes = [], day }) => {
  const [milestones, week] = await Promise.all([
    currentList(goal._id),
    WeekPlan.findOne({ goal: goal._id, weekStart: weekStart(day) }).lean(),
  ]);
  const version = (goal.planVersion || 0) + 1;
  await PlanVersion.create({
    user: goal.user,
    goal: goal._id,
    version,
    reason,
    changes,
    milestones: milestones.map(({ milestoneId, ...m }) => ({ ...m, milestoneId })),
    week: week ? { focus: week.focus, targets: week.targets, weekStart: week.weekStart } : undefined,
    deadline: goal.deadline ? toDayKey(goal.deadline) : null,
    hoursPerDay: goal.estimatedDailyHours,
  });
  await Goal.updateOne({ _id: goal._id }, { $set: { planVersion: version } });
  goal.planVersion = version;
  return version;
};

// The answer for goal + plan pages after a change.
const planState = async (goalId) => {
  const [goal, roadmap] = await Promise.all([Goal.findById(goalId), Roadmap.find({ goal: goalId }).sort({ order: 1 })]);
  return { goal, roadmap };
};

// ---- Setup (steps 2-6) ----------------------------------------------------

// A draft made for another level, target or timeline is dropped, so the next
// step makes a new one.
const ASPECTS = ["specific", "measurable", "relevant"];
const assertOpen = (goal) => {
  if (goal.planStatus === "locked") throw httpError(409, "This plan is locked. Use Adjust plan to change it.");
};
const cleanSmart = (smart) => ({
  specific: text(smart?.specific, 240),
  measurable: text(smart?.measurable, 240),
  achievable: text(smart?.achievable, 240),
  relevant: text(smart?.relevant, 240),
});

export const levelQuestions = async (goal, day) => {
  assertOpen(goal);
  return askLevel(goal, day);
};

const cleanAnswers = (list) =>
  (Array.isArray(list) ? list : [])
    .slice(0, 5)
    .map((a) => ({
      question: text(a.question, 160),
      answers: (Array.isArray(a.answers) ? a.answers : []).map((x) => text(x, 120)).filter(Boolean).slice(0, 6),
      ...(ASPECTS.includes(a.aspect) ? { aspect: a.aspect } : {}),
    }))
    .filter((a) => a.question && a.answers.length);

// Step 2 answers: [{ question, answers }], other (short text).
export const saveLevel = async (goal, { answers, other }) => {
  assertOpen(goal);
  const clean = cleanAnswers(answers).map(({ question, answers: picked }) => ({ question, answers: picked }));
  const otherText = text(other, 300);
  const before = goal.startingLevel;
  goal.levelAnswers = clean;
  goal.startingLevel = [...clean.map((a) => `${a.question} ${a.answers.join(", ")}`), otherText].filter(Boolean).join(" · ").slice(0, 600);
  if (goal.startingLevel !== before) goal.draftPlan = undefined;
  // A new level means a new estimate (and new follow-up questions).
  goal.feasibility = undefined;
  await goal.save();
  return goal;
};

// Step 3: what exactly, how it's measured, why. The questions build on the level.
export const smartQuestions = async (goal, day) => {
  assertOpen(goal);
  return askSmart(goal, day);
};

export const saveSmart = async (goal, { answers, doneLooksLike }) => {
  assertOpen(goal);
  const done = text(doneLooksLike, 200);
  if (!done) throw httpError(400, "Pick or write what done looks like.");
  const target = () => JSON.stringify([(goal.smartAnswers || []).map((a) => [a.question, [...a.answers]]), goal.doneLooksLike]);
  const before = target();
  goal.smartAnswers = cleanAnswers(answers);
  goal.doneLooksLike = done;
  if (target() !== before) goal.draftPlan = undefined;
  // A different target needs a different number of hours.
  goal.feasibility = undefined;
  await goal.save();
  return goal;
};

// Plain arithmetic: can `totalHours` fit before `deadline` at `hours` a day?
// lost: hours the availability calendar takes out before the deadline.
export const verdictFor = ({ totalHours, day, deadline, hours, lost = 0 }) => {
  const perDay = hours * FOLLOW_THROUGH;
  const suggestedDeadline = addDays(day, Math.ceil(totalHours / perDay + lost / hours));
  let verdict = "realistic";
  if (deadline) {
    const available = Math.max(0, Math.max(0, daysBetween(day, deadline)) * perDay - lost * FOLLOW_THROUGH);
    verdict = available >= totalHours ? "realistic" : available >= totalHours * 0.8 ? "tight" : "unrealistic";
  }
  return { verdict, suggestedDeadline };
};

// Step 4: is `deadline` realistic at `hoursPerDay`? The AI estimates the hours
// from the user's level (once per level); the verdict is plain arithmetic.
export const feasibilityFor = async (goal, { deadline, hoursPerDay, day }) => {
  const hours = Math.min(16, Math.max(0.25, Number(hoursPerDay) || goal.estimatedDailyHours || 1));
  let totalHours = goal.feasibility?.totalHours;
  let reason = goal.feasibility?.reason;
  if (!totalHours) {
    const { data } = await estimateHours(goal, day);
    totalHours = data.totalHours;
    reason = data.reason;
  }

  // Days marked on the availability calendar count against the time left.
  const marks = await loadMarks(goal.user);
  const lost = lostHours(marks, day, deadline || addDays(day, Math.ceil(totalHours / (hours * FOLLOW_THROUGH))), hours);
  const { verdict, suggestedDeadline } = verdictFor({ totalHours, day, deadline, hours, lost });

  goal.feasibility = { verdict, suggestedDeadline, reason, totalHours, checkedFor: `${deadline || ""}|${hours}` };
  await goal.save();
  return goal.feasibility;
};

// Step 5: the SMART goal, monthly milestones with their weeks, and the first
// week's targets, saved as the draft plan.
export const proposePlan = async (goal, day) => {
  assertOpen(goal);
  const hoursPerWeek = Math.round((goal.estimatedDailyHours || 1) * 7 * FOLLOW_THROUGH * 10) / 10;
  const weeksAvailable = goal.deadline ? Math.max(1, Math.floor(daysBetween(day, toDayKey(goal.deadline)) / 7)) : 26;
  const { data, source } = await proposeMilestones(goal, day, { weeksAvailable, hoursPerWeek });

  goal.draftPlan = {
    milestones: data.milestones.map((m, i) => ({ ...m, weeks: cleanWeeks(m.weeks).slice(0, m.estimatedWeeks), key: `m${Date.now().toString(36)}${i}`, userEdited: false })),
    firstWeek: data.firstWeek,
    source,
  };
  goal.smart = cleanSmart(data.smart);
  goal.planStatus = "review";
  await goal.save();
  return goal;
};

// Step 6 edits before locking (inline edit, reorder, delete, add).
export const saveDraft = async (goal, { milestones, firstWeek, smart }) => {
  assertOpen(goal);
  const list = cleanMilestones(milestones);
  // Plain copies: the old subdocument can't be put back into a new draftPlan.
  const oldWeek = goal.draftPlan?.firstWeek?.focus
    ? { focus: goal.draftPlan.firstWeek.focus, targets: [...(goal.draftPlan.firstWeek.targets || [])] }
    : undefined;
  const oldByKey = new Map((goal.draftPlan?.milestones || []).map((m) => [m.key, { items: [...m.items], weeks: cleanWeeks(m.weeks) }]));
  if (smart?.specific) goal.smart = cleanSmart(smart);
  goal.draftPlan = {
    milestones: list.map(({ milestoneId, ...m }) => ({ ...m, weeks: keepWeeks(m, oldByKey.get(m.key)) })),
    firstWeek: firstWeek?.focus
      ? { focus: text(firstWeek.focus, 60), targets: (firstWeek.targets || []).map((t) => text(t, 140)).filter(Boolean).slice(0, 4) }
      : oldWeek,
    source: goal.draftPlan?.source || undefined,
  };
  await goal.save();
  return goal;
};

// "Lock plan": the draft becomes the goal's milestones, this week gets its
// focus, and daily tasks start. Old goals keep their task history; their old
// roadmap is saved as version 0 in Plan history.
export const lockPlan = async (goal, day) => {
  if (goal.planStatus === "locked") throw httpError(409, "This plan is already locked.");
  const draft = goal.draftPlan?.milestones || [];
  if (!draft.length) throw httpError(400, "There's no proposed plan to lock yet.");
  const list = cleanMilestones(draft.map((m) => ({ ...m.toObject?.() ?? m, milestoneId: null })));

  const old = await currentList(goal._id);
  if (old.length && !(await PlanVersion.exists({ goal: goal._id, version: 0 }))) {
    await PlanVersion.create({
      user: goal.user,
      goal: goal._id,
      version: 0,
      reason: "Old roadmap, before the new setup",
      milestones: old,
      deadline: goal.deadline ? toDayKey(goal.deadline) : null,
      hoursPerDay: goal.estimatedDailyHours,
    });
  }
  await Roadmap.deleteMany({ goal: goal._id });
  await writeMilestones(goal, list, day);

  const first = await Roadmap.findOne({ goal: goal._id }).sort({ order: 1 });
  const week = goal.draftPlan.firstWeek;
  if (week?.focus) {
    await WeekPlan.findOneAndUpdate(
      { goal: goal._id, weekStart: weekStart(day) },
      { $set: { user: goal.user, milestone: first._id, focus: week.focus, targets: week.targets, status: "accepted" } },
      { upsert: true },
    );
  }

  goal.tasksBase = await countDoneTasks(goal._id);
  goal.planStatus = "locked";
  goal.roadmapGenerated = true;
  goal.startedOn = goal.startedOn || day;
  goal.currentPhase = 1;
  goal.lastAIGeneratedAt = new Date();
  goal.draftPlan = undefined;
  await goal.save();
  await syncGoalProgress(goal._id);
  await snapshot(goal, { reason: "Locked the plan", day });
  return planState(goal._id);
};

// ---- Changing a locked plan -----------------------------------------------

export const shortDate = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const hoursLabel = (h) => (h < 1 ? `${Math.round(h * 60)} min` : `${h}h`);

// Deadline / hours-a-day changes, in the same words as planDiff.
export const settingsDiff = (goal, { deadline, hoursPerDay }) => {
  const out = [];
  const oldDeadline = goal.deadline ? toDayKey(goal.deadline) : null;
  if (deadline && deadline !== oldDeadline) {
    out.push({ type: "changed", title: "Deadline", detail: `${oldDeadline ? shortDate(oldDeadline) : "none"} → ${shortDate(deadline)}` });
  }
  if (hoursPerDay && Number(hoursPerDay) !== goal.estimatedDailyHours) {
    out.push({ type: "changed", title: "Time a day", detail: `${hoursLabel(goal.estimatedDailyHours || 1)} → ${hoursLabel(Number(hoursPerDay))}` });
  }
  return out;
};

// When the milestones would end (completed ones keep their dates).
export const plannedEnd = (list, day) => {
  const open = list.filter((m) => m.status !== "completed");
  if (!open.length) return null;
  const firstStart = open[0].startDate && toDayKey(open[0].startDate) <= day ? toDayKey(open[0].startDate) : weekStart(day);
  return addDays(firstStart, open.reduce((sum, m) => sum + m.estimatedWeeks * 7, 0) - 1);
};

// Apply a new milestone list (from the editor, or later from the review
// chat). baseVersion must be the version the user looked at.
export const applyPlan = async (goal, day, { milestones, baseVersion, reason, deadline, hoursPerDay }) => {
  if (goal.planStatus !== "locked") throw httpError(409, "Lock the plan first.");
  if (Number(baseVersion) !== goal.planVersion) {
    throw httpError(409, "The plan changed since you opened it. Reload the page and try again.");
  }
  const before = await currentList(goal._id);
  const after = milestones ? cleanMilestones(milestones) : null;
  const milestoneDiff = after ? planDiff(before, after) : [];
  const settings = settingsDiff(goal, { deadline, hoursPerDay });
  const diff = [...milestoneDiff, ...settings];
  if (!diff.length) throw httpError(400, "Nothing changed.");

  if (milestoneDiff.length) {
    await writeMilestones(goal, after, day);
    await syncGoalProgress(goal._id);
  }
  if (settings.length) {
    if (deadline) goal.deadline = deadline;
    if (hoursPerDay) goal.estimatedDailyHours = Math.min(16, Math.max(0.25, Number(hoursPerDay)));
    await goal.save();
    if (goal.feasibility?.totalHours) {
      await feasibilityFor(goal, { deadline: goal.deadline ? toDayKey(goal.deadline) : null, hoursPerDay: goal.estimatedDailyHours, day });
    }
  }

  // The week pointed at a milestone that's gone: point it at the active one.
  const week = await WeekPlan.findOne({ goal: goal._id, weekStart: weekStart(day) });
  if (week && !(week.milestone && (await Roadmap.exists({ _id: week.milestone })))) {
    week.milestone = (await Roadmap.findOne({ goal: goal._id, status: "active" }))?._id || null;
    await week.save();
  }

  const version = await snapshot(goal, { reason: text(reason, 80) || "Adjusted the plan", changes: diffInWords(diff), day });
  return { ...(await planState(goal._id)), version, changes: diffInWords(diff) };
};

export const listVersions = (goal) =>
  PlanVersion.find({ goal: goal._id }).sort({ version: -1 }).limit(50).lean();

// "Plan every week": the AI fills in the weeks of milestones that have no
// outline yet (older goals, or topics the user changed). It only adds detail:
// titles, topics, lengths and order stay, so it isn't a new plan version.
export const fillWeeks = async (goal, day) => {
  const docs = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });
  const missing = docs.filter((d) => d.status !== "completed" && !d.weeks?.length);
  if (!missing.length) return docs;
  const { data } = await planWeeks(
    goal,
    day,
    missing.map((d, i) => ({
      id: `m${i + 1}`,
      title: d.title,
      description: d.description || "",
      topics: d.focus.filter((x) => !(d.itemsKnown || []).includes(x)),
      weeks: weeksOf(d),
    })),
  );
  await Promise.all(
    missing.map((d, i) => {
      const weeks = cleanWeeks(data.milestones.find((m) => m.id === `m${i + 1}`)?.weeks).slice(0, weeksOf(d));
      if (!weeks.length) return null;
      d.weeks = weeks;
      return d.save();
    }),
  );
  return docs;
};

// Restore = apply that version's milestones as a new version (so it can be undone too).
export const restoreVersion = async (goal, day, { version, baseVersion }) => {
  const saved = await PlanVersion.findOne({ goal: goal._id, version: Number(version) }).lean();
  if (!saved) throw httpError(404, "That version doesn't exist.");
  return applyPlan(goal, day, {
    milestones: saved.milestones.map((m) => ({ ...m, items: m.items, milestoneId: m.milestoneId ? String(m.milestoneId) : null })),
    baseVersion,
    reason: `Restored version ${saved.version}`,
    deadline: saved.deadline || undefined,
    hoursPerDay: saved.hoursPerDay || undefined,
  });
};

// Goals made before goal setup existed: "review", with a banner asking for
// their level. Their old roadmap keeps making daily tasks until they lock a
// new plan. Runs at startup; does nothing once every goal has a planStatus.
export const markOldGoalsForReview = async () => {
  const res = await Goal.collection.updateMany(
    { planStatus: { $exists: false } },
    [{ $set: { planStatus: { $cond: [{ $eq: ["$roadmapGenerated", true] }, "review", "draft"] } } }],
  );
  return res.modifiedCount;
};

export const currentWeek = (goalId, day) => WeekPlan.findOne({ goal: goalId, weekStart: weekStart(day) }).lean();
