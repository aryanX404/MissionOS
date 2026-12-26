// The goal review chat: talk about one goal's plan with the AI. Answers are
// plain text; when the user asks for (or agrees to) a change, the answer
// carries a proposal shown as a diff with [Apply] [Ignore]. Nothing in the
// plan changes until Apply, and a locked plan's Apply makes a new version
// (so it can be undone from Plan history like any other change).

import GoalChatMessage from "../models/GoalChatMessage.js";
import { goalChat } from "../ai/goalPlanning.js";
import { planDiff } from "../utils/planDiff.js";
import { applyPlan, cleanMilestones, currentList, plannedEnd, saveDraft, settingsDiff, shortDate, verdictFor, currentWeek } from "./planService.js";
import { liveProgress } from "./progressService.js";
import { loadMarks, marksBetween, markWords } from "./availabilityService.js";
import { cleanWeeks, keepWeeks } from "./weekOutline.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";
import { httpError } from "../middlewares/errorMiddleware.js";

const HISTORY = 12; // messages the AI sees

// Cut at a word, with "…".
const clip = (str, max) => (str.length <= max ? str : `${str.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);
const smartOf = (goal) =>
  goal.smart?.specific ? { specific: goal.smart.specific, measurable: goal.smart.measurable, relevant: goal.smart.relevant } : null;
const isLocked = (goal) => goal.planStatus === "locked";

// The plan the chat talks about: the locked milestones, or the draft during setup.
const planList = async (goal) => {
  if (isLocked(goal)) return currentList(goal._id);
  return (goal.draftPlan?.milestones || []).map((m) => ({
    key: m.key,
    title: m.title,
    description: m.description || "",
    items: m.items || [],
    estimatedWeeks: m.estimatedWeeks,
    weeks: cleanWeeks(m.weeks),
    userEdited: Boolean(m.userEdited),
    status: "pending",
  }));
};

// Diff matching: saved milestones by id, draft ones by key.
const forDiff = (list) => list.map((m) => ({ ...m, milestoneId: m.milestoneId || m.key }));

const chatInput = async (goal, day, list, history, message) => {
  const [progress, week, marks] = await Promise.all([
    isLocked(goal) ? liveProgress([goal]) : null,
    isLocked(goal) ? currentWeek(goal._id, day) : null,
    loadMarks(goal.user),
  ]);
  const live = progress?.get(String(goal._id));
  const deadline = goal.deadline ? toDayKey(goal.deadline) : null;
  return {
    today: day,
    goal: goal.title,
    description: goal.description || "",
    level: goal.startingLevel || "",
    doneLooksLike: goal.doneLooksLike || "",
    smart: smartOf(goal),
    deadline,
    daysLeft: deadline ? daysBetween(day, deadline) : null,
    hoursPerDay: goal.estimatedDailyHours || 1,
    feasibility: goal.feasibility?.verdict ? { verdict: goal.feasibility.verdict, estimatedTotalHours: goal.feasibility.totalHours } : null,
    planStage: isLocked(goal) ? "locked (changes need the user's Apply)" : "draft (being set up)",
    milestones: list.map((m, i) => ({
      id: `m${i + 1}`,
      title: m.title,
      description: m.description,
      items: m.items,
      estimatedWeeks: m.estimatedWeeks,
      status: m.status || "pending",
      ...(m.startDate ? { dates: `${toDayKey(m.startDate)} to ${toDayKey(m.endDate)}` } : {}),
    })),
    milestonesEnd: plannedEnd(list, day),
    thisWeek: week ? { focus: week.focus, targets: week.targets, status: week.status } : goal.draftPlan?.firstWeek || null,
    progress: live ? { percent: live.progress, milestone: live.phase ? `${live.phase.phaseNumber} of ${live.phaseCount}` : null } : null,
    journey: (goal.journeySummary || "").slice(0, 500),
    // Busy / away days from the availability calendar (the next 12 weeks).
    markedDays: Object.entries(marksBetween(marks, day, addDays(day, 83)))
      .slice(0, 40)
      .map(([d, m]) => `${shortDate(d)}: ${markWords(m)}`),
    conversation: history.map((m) => ({ role: m.role, text: m.content.slice(0, 600) })),
    message,
  };
};

// Turn the AI's small changes into the whole milestone list after them.
// Unknown ids and changes to completed milestones are dropped.
const applyChanges = (list, changes) => {
  let out = list.map((m) => ({ ...m, items: [...m.items] }));
  const ids = new Map(out.map((m, i) => [`m${i + 1}`, m]));
  const settings = {};
  // A milestone that may change: known id, not completed, not removed yet.
  const find = (id) => {
    const m = ids.get(id);
    return m && m.status !== "completed" && out.includes(m) ? m : null;
  };
  // Where something placed "after" `id` goes ("start" = first; unknown = last).
  const indexAfter = (id) => {
    if (!id || id === "start") return 0;
    const at = out.indexOf(ids.get(id));
    return at === -1 ? out.length : at + 1;
  };

  changes.forEach((c, n) => {
    if (c.op === "deadline" && c.date) settings.deadline = c.date;
    else if (c.op === "hours" && c.hoursPerDay) settings.hoursPerDay = Math.round(c.hoursPerDay * 4) / 4;
    else if (c.op === "edit") {
      const m = find(c.milestone);
      if (!m) return;
      if (c.title) m.title = c.title;
      if (c.description) m.description = c.description;
      if (c.items?.length) {
        m.weeks = keepWeeks({ items: c.items, weeks: m.weeks }, m);
        m.items = c.items;
      }
      if (c.estimatedWeeks) m.estimatedWeeks = c.estimatedWeeks;
      m.userEdited = true;
    } else if (c.op === "remove") {
      const m = find(c.milestone);
      if (m) out = out.filter((x) => x !== m);
    } else if (c.op === "move") {
      const m = find(c.milestone);
      if (!m) return;
      out = out.filter((x) => x !== m);
      out.splice(Math.min(indexAfter(c.after), out.length), 0, m);
    } else if (c.op === "add" && c.title) {
      const fresh = {
        key: `c${Date.now().toString(36)}${n}`,
        title: c.title,
        description: c.description || "",
        items: c.items?.length ? c.items : [c.title],
        estimatedWeeks: c.estimatedWeeks || 2,
        userEdited: true,
        status: "pending",
      };
      out.splice(Math.min(indexAfter(c.after ?? c.milestone), out.length), 0, fresh);
    }
  });
  // Completed milestones stay first, in their order.
  out = [...out.filter((m) => m.status === "completed"), ...out.filter((m) => m.status !== "completed")];
  return { list: out, settings };
};

// The proposal saved with the message, or null when it changes nothing.
const buildProposal = (goal, day, list, aiProposal) => {
  if (!aiProposal?.changes?.length) return null;
  const { list: after, settings } = applyChanges(list, aiProposal.changes);
  let clean;
  try {
    clean = cleanMilestones(after);
  } catch {
    return null;
  }
  const withStatus = clean.map((m, i) => ({ ...m, status: after[i].status, startDate: after[i].startDate }));
  const changes = [...planDiff(forDiff(list), forDiff(clean)), ...settingsDiff(goal, settings)];
  if (!changes.length) return null;

  // Honest about time: say when the new plan runs past the deadline.
  const deadline = settings.deadline || (goal.deadline ? toDayKey(goal.deadline) : null);
  const end = plannedEnd(withStatus, day);
  if (deadline && end && end > deadline) {
    changes.push({ type: "warning", title: "Runs past the deadline", detail: `Milestones would end around ${shortDate(end)}; deadline ${shortDate(deadline)}` });
  } else if (settings.deadline || settings.hoursPerDay) {
    const totalHours = goal.feasibility?.totalHours;
    if (totalHours) {
      const { verdict } = verdictFor({ totalHours, day, deadline, hours: settings.hoursPerDay || goal.estimatedDailyHours || 1 });
      changes.push({ type: verdict === "realistic" ? "note" : "warning", title: `Timeline: ${verdict}`, detail: "" });
    }
  }

  return {
    summary: aiProposal.summary,
    milestones: clean.map((m) => ({ ...m, milestoneId: m.milestoneId || undefined })),
    deadline: settings.deadline,
    hoursPerDay: settings.hoursPerDay,
    changes,
    planStatus: isLocked(goal) ? "locked" : "draft",
    baseVersion: goal.planVersion || 0,
    state: "proposed",
  };
};

export const listMessages = (goal) => GoalChatMessage.find({ goal: goal._id }).sort({ _id: -1 }).limit(200).lean().then((list) => list.reverse());

// One turn: the user's message and the AI's answer (saved only if the AI answered).
export const sendMessage = async (goal, day, message) => {
  const text = String(message || "").trim().slice(0, 1000);
  if (!text) throw httpError(400, "Write a message first.");
  const [list, recent] = await Promise.all([
    planList(goal),
    GoalChatMessage.find({ goal: goal._id }).sort({ _id: -1 }).limit(HISTORY).lean(),
  ]);
  const input = await chatInput(goal, day, list, recent.reverse(), text);
  const { data, source } = await goalChat(goal.user, day, input);

  // Older open proposals go stale: only the newest one can be applied.
  await GoalChatMessage.updateMany(
    { goal: goal._id, "proposal.state": "proposed" },
    { $set: { "proposal.state": "ignored" } },
  );
  const proposal = buildProposal(goal, day, list, data.proposal);
  const [userMsg, reply] = await GoalChatMessage.create([
    { user: goal.user, goal: goal._id, role: "user", content: text },
    { user: goal.user, goal: goal._id, role: "assistant", content: data.reply, source, proposal: proposal || undefined },
  ]);
  return [userMsg, reply];
};

const ownedProposal = async (goal, messageId) => {
  const msg = await GoalChatMessage.findOne({ _id: messageId, goal: goal._id });
  if (!msg?.proposal) throw httpError(404, "That suggestion doesn't exist.");
  if (msg.proposal.state !== "proposed") throw httpError(409, "That suggestion was already applied or set aside.");
  return msg;
};

// [Apply]: locked plans get a new version; drafts get their milestones replaced.
export const applyMessage = async (goal, day, messageId) => {
  const msg = await ownedProposal(goal, messageId);
  const p = msg.proposal;
  const stage = isLocked(goal) ? "locked" : "draft";
  if (p.planStatus !== stage || (stage === "locked" && p.baseVersion !== goal.planVersion)) {
    msg.proposal.state = "ignored";
    await msg.save();
    throw httpError(409, "The plan changed since this suggestion. Ask again to get a fresh one.");
  }

  let result;
  if (stage === "locked") {
    result = await applyPlan(goal, day, {
      milestones: p.milestones.map((m) => m.toObject?.() ?? m),
      baseVersion: p.baseVersion,
      reason: clip(`Review chat: ${p.summary}`, 80),
      deadline: p.deadline || undefined,
      hoursPerDay: p.hoursPerDay || undefined,
    });
    msg.proposal.appliedVersion = result.version;
  } else {
    await saveDraft(goal, { milestones: p.milestones.map((m) => m.toObject?.() ?? m) });
    if (p.deadline) goal.deadline = p.deadline;
    if (p.hoursPerDay) goal.estimatedDailyHours = p.hoursPerDay;
    if (p.deadline || p.hoursPerDay) {
      // The verdict follows (no AI call when the hours estimate exists).
      if (goal.feasibility?.totalHours) {
        const { verdict, suggestedDeadline } = verdictFor({
          totalHours: goal.feasibility.totalHours,
          day,
          deadline: goal.deadline ? toDayKey(goal.deadline) : null,
          hours: goal.estimatedDailyHours || 1,
        });
        goal.feasibility.verdict = verdict;
        goal.feasibility.suggestedDeadline = suggestedDeadline;
      }
      await goal.save();
    }
    result = { goal };
  }
  msg.proposal.state = "applied";
  await msg.save();
  return { ...result, message: msg };
};

export const ignoreMessage = async (goal, messageId) => {
  const msg = await ownedProposal(goal, messageId);
  msg.proposal.state = "ignored";
  await msg.save();
  return msg;
};
