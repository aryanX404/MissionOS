// AI for setting up and changing a goal's plan (the "plan" job, AI_MODEL_PLAN),
// plus "Swap" for one daily task (the "daily" job).
//
//   levelQuestions   step 2: what the user can already do, as chips
//   smartQuestions   step 3: follow-ups on that level (specific, measurable,
//                    relevant) + "done looks like" options
//   estimateHours    step 4: focused hours from the user's level to "done"
//   proposeMilestones step 5: the goal in SMART form, monthly milestones with
//                    every week outlined, and the first week's targets
//   planWeeks        the week outline for milestones that don't have one
//   proposeWeek      one week's focus and targets, as the week starts
//   swapTask         one task -> an alternative of the same scope and minutes
//
// Each returns { data, source } or throws a 503 with a friendly message
// (askOrFail): nothing in the plan changes when the AI fails. With
// AI_PROVIDER=offline the simple offline versions below are used.
import { z } from "zod";
import { askOrFail, jsonSchemaOf } from "./index.js";
import { detectGoalType, templateRoadmap } from "../services/ai/templatePlanner.js";
import { outlineFor } from "../services/weekOutline.js";

const short = (max) => z.string().trim().min(1).max(max);
const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// ---- Schemas --------------------------------------------------------------

const options = z.array(short(60)).min(2).max(5);

// The words around a step's questions, written for this goal.
const wording = { heading: short(100), lead: short(200) };

export const levelSchema = z.object({
  ...wording,
  example: short(160),
  questions: z.array(z.object({ question: short(160), multi: z.boolean(), options })).min(2).max(4),
  suggestedHoursPerDay: z.number().min(0.25).max(8),
});

export const smartQuestionsSchema = z.object({
  ...wording,
  questions: z
    .array(
      z.object({
        aspect: z.enum(["specific", "measurable", "relevant"]),
        question: short(160),
        multi: z.boolean(),
        options,
      }),
    )
    .min(2)
    .max(4),
  doneOptions: z.array(short(140)).length(3),
  suggestedWeeks: z.number().int().min(1).max(104),
});

export const hoursSchema = z.object({
  totalHours: z.number().int().min(5).max(5000),
  reason: short(200),
});

// One week of a milestone, in outline. Its targets come when the week starts,
// so they can build on what really got done.
const outlineWeek = z.object({ focus: short(80), outcome: short(160) });

const milestone = z.object({
  title: short(80),
  description: short(240),
  items: z.array(short(80)).min(2).max(6),
  estimatedWeeks: z.number().int().min(1).max(8),
  weeks: z.array(outlineWeek).min(1).max(8),
});

export const week = z.object({
  focus: short(60),
  targets: z.array(short(140)).min(2).max(4),
});

export const milestonesSchema = z.object({
  smart: z.object({ specific: short(240), measurable: short(240), achievable: short(240), relevant: short(240) }),
  milestones: z.array(milestone).min(1).max(12),
  firstWeek: week,
});

export const weeksSchema = z.object({
  milestones: z.array(z.object({ id: short(10), weeks: z.array(outlineWeek).min(1).max(12) })).min(1).max(12),
});

export const swapSchema = z.object({
  task: z.object({
    title: short(200),
    minutes: z.number().int().min(5).max(45),
    why: z.string().trim().max(240),
    steps: z.array(short(160)).min(2).max(4),
    doneWhen: z.string().trim().max(200),
    resource: z.string().trim().max(160),
  }),
});

// Goal review chat: a plain answer, plus (only when the user asks for or
// agrees to a change) a proposal as a list of small changes. The server turns
// the changes into a diff the user can Apply or Ignore.
const change = z.object({
  op: z.enum(["edit", "add", "remove", "move", "deadline", "hours"]),
  // Milestone id from the input ("m1", "m2", ...): the one to edit/remove/move,
  // or for "add"/"move" the one it goes after ("start" = first).
  milestone: z.string().max(10).optional(),
  after: z.string().max(10).optional(),
  title: z.string().trim().max(80).optional(),
  description: z.string().trim().max(240).optional(),
  items: z.array(short(80)).max(8).optional(),
  estimatedWeeks: z.number().int().min(1).max(12).optional(),
  date: dayKey.optional(),
  hoursPerDay: z.number().min(0.25).max(8).optional(),
});

export const goalChatSchema = z.object({
  reply: short(1500),
  proposal: z
    .object({
      summary: short(120),
      changes: z.array(change).min(1).max(12),
    })
    .nullable()
    .default(null),
});

// Sent to the model: like goalChatSchema, but "proposal" may be left out.
const goalChatJson = (() => {
  const json = jsonSchemaOf(z.object({ reply: short(1500), proposal: goalChatSchema.shape.proposal.unwrap().unwrap() }));
  json.properties.reply.description = "Your answer: plain text, at most ~120 words";
  json.properties.proposal.description = "Only when the user asks for or agrees to a change. Leave out otherwise.";
  json.required = ["reply"];
  return json;
})();

// ---- Prompts --------------------------------------------------------------

const WEEK_SYSTEM = `Plan ONE week (Monday to Sunday) of a long-term goal.
The input has the goal, the user's level, the current milestone (its topics, what's already done or known, and which week of the milestone this is), last week's focus and targets with what got done, and the hours available this week.
- plannedThisWeek is what the roadmap set aside for this week. Keep to it, unless last week's results show the user isn't ready for it or is already past it.
- smart is the goal in SMART form: the targets must lead towards its measure.
- focus: at most 5 words, the theme of this week, taken from the milestone's topics. Move on from what's done; come back to anything last week left unfinished only if it still matters.
- targets: 2-4 SMART outcomes the user can tick at the end of the week: a verb, a number or a finished thing, and nothing vague ("Write 3 programs using classes", not "learn about classes"), together sized for hoursThisWeek. They must split easily into daily tasks of up to 45 minutes.
- markedDays are days the user has less or no time (exams, travel, events). hoursThisWeek already counts them: when it is well below usualHoursThisWeek, plan fewer or smaller targets.
- If this is the milestone's last week, include one target that shows the milestone is done.
No URLs. Answer only in the JSON shape given.`;

const GOAL_CHAT_SYSTEM = `You are a calm, honest planning coach talking with someone about ONE long-term goal and its plan.
The input has the goal, their level, what "done" looks like, deadline, hours per day, the milestones (ids m1, m2, ...), this week's focus, progress, marked busy days, and the conversation so far.
- Answer in plain text: short (at most 120 words), warm, specific to their plan. No markdown headings, no lists longer than 4 lines.
- milestonesEnd is when the milestones finish at their weeks. If it is after the deadline, the plan does NOT fit: say so plainly whenever timing comes up.
- Be honest about time: if a request won't fit the deadline at their hours, say so and offer a real trade-off (move the deadline, more time a day, or less scope).
- proposal: null unless the user asks for a change or clearly agrees to one you suggested. Then give the smallest set of changes that does it: change ONLY what they asked for (keep every other topic, title and week as it is).
- You cannot change the plan yourself; only the user's Apply does. So never write "I have updated", "I changed" or "I've adjusted". Write "If you apply this, ..." instead.
- changes: edit (milestone + any of title/description/items/estimatedWeeks), add (after = milestone id or "start", plus title, description, items 2-6, estimatedWeeks), remove (milestone), move (milestone, after), deadline (date YYYY-MM-DD), hours (hoursPerDay).
- Never edit, remove or move a milestone whose status is "completed". Never invent ids.
- If they ask about something other than this goal, answer briefly and steer back.
Answer only in the JSON shape given.`;


const FIT_GOAL = `- First work out what KIND of goal this is: learning a subject, body and health, a career step, an exam, something to build, a habit, money, a creative or personal goal. Then speak the way a good coach in exactly that field speaks. Only a learning goal is about knowing, studying or courses: never use those words for a marathon, a weight, a savings or a habit goal.`;

const LEVEL_SYSTEM = `You are an experienced mentor or coach in the field of this goal, meeting someone for the first time. Find out exactly where they stand TODAY, so their plan starts at the right place.
${FIT_GOAL}
- heading: the question at the top of the page, at most 8 words, about their starting point in this goal ("How much are you running now?", "How much C++ do you know?", "How much do you save today?").
- lead: one sentence of at most 14 words on why an honest answer helps this plan ("Be honest, so your first weeks are safe and not too hard.").
- example: something a person with this goal might add in their own words, in the first person, at most 12 words, without "e.g." ("I had a knee injury last year", "I did a course but forgot most of it").
Read the goal and their own description, then ask 2-4 short multiple-choice questions about their CURRENT LEVEL in this goal.
- First question: their overall level, with options that describe what someone does or can do ("I can write small programs alone", "I run 5 km without stopping"), never labels like "Beginner" or "Intermediate".
- Next questions: the 1-3 facts that most change where the plan should start. Name real skills, tools, numbers or results from this field (for a software engineer: languages used, data structures, projects shipped; for a marathon: runs per week, longest recent run; for a language: script, listening, speaking; for saving money: what is left at the end of a month).
- For a goal that strains the body, make one question about injuries or health limits.
- Each question has 2-5 options of at most 8 words, from least to most advanced. Always include an honest "not yet" option. multi=true only when several can be true at once.
- Never ask what the description already says ("I know Python basics" means don't ask whether they know Python); go one level deeper instead.
- Don't ask about targets, deadlines, motivation or free time. Those come later.
- suggestedHoursPerDay: a daily time an ordinary busy person could keep up for this goal (0.25-8).
Plain, warm English, speaking to "you". Answer only in the JSON shape given.`;

const SMART_SYSTEM = `You are an experienced mentor helping someone turn a wish into a SMART goal: Specific, Measurable, Achievable, Relevant, Time-bound.
The input has the goal, their description and their answers about their current level. Ask 2-4 multiple-choice follow-up questions that BUILD ON that level.
${FIT_GOAL}
- heading: the question at the top of the page, at most 8 words, about the exact target of this goal ("What kind of marathon do you want?", "Which software role do you want?").
- lead: one sentence of at most 14 words on what a clear target gives them in this goal.
- aspect "specific" (1-2 questions): narrow down what exactly they want. Which role, area, event, exam, style or use? For "software engineer" that could be frontend, backend, ML or embedded; for a marathon, finishing it, a time, or a certain race.
- aspect "measurable" (exactly 1 question): the result that would prove it, with countable options in this field ("Get an internship offer", "Ship 3 portfolio projects", "Finish 42.2 km under 5 hours", "Save 50,000 rupees").
- aspect "relevant" (at most 1 question): what it is for, only when the answer would change the plan (campus placement, a job abroad, better health, a charity race).
- Fit the options to their level: a stretch but reachable. Offer a beginner nothing that needs years, and an advanced person no beginner results.
- Each question has 2-5 options of at most 8 words. multi=true only when several can be true at once.
- Never repeat a level question, and never ask what the input already says.
- Don't ask for a deadline or hours per day: the next step does.
- doneOptions: exactly 3 finish lines that a stranger could check with yes or no, each with a number or a finished thing, at most 16 words, from modest to ambitious. No dates in them.
- suggestedWeeks: realistic weeks from their level to the middle option, at a daily time that is normal for this kind of goal. For the body, count the weeks needed to build up safely.
Plain, warm English, speaking to "you". Answer only in the JSON shape given.`;

const HOURS_SYSTEM = `Estimate how many hours of real work or training a person needs to go from their CURRENT level to "doneLooksLike" for this goal. Their target answers say what exactly they are aiming for.
Skip what they can already do. Count everything the goal takes in its own field: practice, projects and revision for a skill; training sessions, strength and stretching for a sport. Be realistic, not optimistic.
reason: one short sentence on what those hours cover (no dates, no hours per day). Answer only in the JSON shape given.`;

const OUTLINE_RULES = `- weeks: one entry per week of the milestone, in order, exactly as many as its weeks. focus: at most 6 words, one theme. outcome: at most 14 words, one thing finished by the end of that week, with a number or a finished thing ("Build a login page with form validation").
- Each week uses what the week before produced. Easier weeks first; the last week of a milestone finishes and checks its result.
- Never use filler weeks ("Learn more", "Continue practising") and never repeat an outcome.`;

const MILESTONES_SYSTEM = `You are an experienced mentor in the field of this goal. Write the roadmap you would give this one person: a SMART goal, then months, then weeks. Daily tasks are made later from the weeks.
The input has the goal, their real level, their target answers, doneLooksLike, weeksAvailable (up to the deadline) and hoursPerWeek.

smart: the goal in SMART form, speaking to "you", one sentence each, at most 25 words:
- specific: exactly what you will achieve, using their own answers.
- measurable: how you will know, with the number or finished thing from doneLooksLike.
- achievable: why this is within reach from their level. Honest, no hype. If weeksAvailable is too short for the full target, say what this plan covers.
- relevant: why it matters to them, from their own words. Never invent a reason: if they gave none, say what it opens up.
- Put no dates and no hours in any of them; the app shows the deadline itself.

milestones: one milestone per MONTH, in order.
- estimatedWeeks: 4 for a normal month (3-5 is fine; the last may be shorter). When weeksAvailable is under 6, use milestones of 1-2 weeks. Only when weeksAvailable is over 48, use longer ones of up to 8 weeks. At most 12 milestones.
- The weeks of all milestones together must not go past weeksAvailable. Leave out what matters least rather than squeezing everything in. Never pad.
- Start just above their level: skip everything they can already do.
- For the body (running, strength, weight): raise the load a little each week, plan easier weeks and rest days, and never train through an injury they mention. Before a race, the last 2-3 weeks get lighter.
- title: at most 6 words. description: one sentence with the measurable result of that month ("You can build and deploy a REST API with a database"). items: 2-6 topics, skills or kinds of session.
- Put real output early: something made, tested or measured in the first month, not only preparation.
- The last milestone ends at doneLooksLike, with time to prepare for it (applications, mock tests, polishing, a rehearsal run).
${OUTLINE_RULES}

firstWeek: focus (at most 5 words, the theme of milestone 1's first week) and 2-4 targets: checkable outcomes sized for hoursPerWeek ("Write 3 programs using loops"), not hours.
No URLs. Answer only in the JSON shape given.`;

const PLAN_WEEKS_SYSTEM = `Someone has a roadmap with milestones for ONE goal. Fill in what each week of each milestone is for.
The input has the goal, their level and the milestones (id, title, topics, number of weeks). The milestones are fixed: use only their topics and keep their order.
- Return every milestone, with its id copied exactly.
${OUTLINE_RULES}
No URLs. Answer only in the JSON shape given.`;

const SWAP_SYSTEM = `Replace one daily task with a different task of the SAME scope, area and minutes.
It must serve the same week focus, not repeat any task already planned today, and start with a verb.
steps: 2-4 short steps. doneWhen: how they know it's finished. resource: a search query or a well-known doc/book name (never a URL).
Answer only in the JSON shape given.`;

// ---- Offline versions (AI_PROVIDER=offline) -------------------------------

// Wording and options for each kind of goal. Without an AI, the kind is
// guessed from the goal's words (detectGoalType).
const OFFLINE_KINDS = {
  learning: {
    heading: "How much do you know already?",
    lead: "Be honest. The plan starts here and skips what you know.",
    example: "I did a course last year but forgot most of it",
    tried: ["Nothing yet", "Watched or read about it", "Followed a course", "Made something small", "Used it for real"],
    want: ["To use it every day", "A job or internship", "Finished projects", "An exam or certificate"],
    proof: ["1 finished project", "3 finished projects", "A passed test"],
    done: ["Finish 1 small project", "Finish 3 projects", "Finish 3 projects and have someone experienced review them"],
  },
  exam: {
    heading: "How far is your preparation?",
    lead: "Be honest, so the plan spends time where marks are missing.",
    example: "I am weak in maths but fine in theory",
    tried: ["Nothing yet", "Read part of the syllabus", "Finished the syllabus once", "Solved past papers", "Took full mock tests"],
    want: ["To pass", "A good score", "A top rank", "To clear old backlogs"],
    proof: ["The whole syllabus covered", "10 past papers solved", "A target score in mock tests"],
    done: ["Cover the whole syllabus once", "Cover the syllabus and solve 10 past papers", "Reach my target score in 3 mock tests in a row"],
  },
  fitness: {
    heading: "How active are you right now?",
    lead: "Be honest, so your first weeks are safe and not too hard.",
    example: "I had a knee injury last year",
    tried: ["Nothing yet", "A session now and then", "1-2 sessions a week", "3 or more sessions a week", "A race or event"],
    want: ["To finish an event", "A better time or result", "To get fit and healthy", "To stay regular"],
    proof: ["Finishing the full distance", "A target time or number", "3 sessions every week"],
    done: ["Train 3 times a week for 8 weeks", "Reach my full target once", "Reach my full target and beat my own time or number"],
  },
  project: {
    heading: "How far along is it?",
    lead: "Be honest. The plan starts from what already exists.",
    example: "I have sketches but no working version",
    tried: ["Nothing yet", "An idea on paper", "A rough first version", "A working version", "People already use it"],
    want: ["A first working version", "Something people use", "Something for my portfolio", "Something I can sell"],
    proof: ["1 working version", "10 people using it", "A public launch"],
    done: ["Finish 1 working version", "Finish it and have 10 people try it", "Launch it in public and fix the first 10 problems"],
  },
  career: {
    heading: "Where are you in your career now?",
    lead: "Be honest, so the plan closes the gaps that matter.",
    example: "I have two college projects but no internship",
    tried: ["Nothing yet", "Learned the basics", "Finished projects", "Applied to a few places", "Worked in this field"],
    want: ["An internship", "A first job", "A better role", "My own clients"],
    proof: ["An offer", "5 interviews", "3 portfolio projects"],
    done: ["Finish 3 portfolio projects", "Send 30 applications and get 5 interviews", "Get 1 written offer"],
  },
  general: {
    heading: "Where are you right now?",
    lead: "Be honest. Your plan starts from here.",
    example: "I tried this last year and stopped after a month",
    tried: ["Nothing yet", "Thought it through", "Tried it a few times", "Do it regularly", "Reached part of it"],
    want: ["One clear result", "A steady habit", "To be ready for an event", "A change that lasts"],
    proof: ["1 finished result", "3 finished results", "8 weeks without a gap"],
    done: ["Finish the first clear result", "Keep it going for 8 weeks without a gap", "Reach the full goal and keep it for 4 weeks"],
  },
};
const offlineKind = (goal) => OFFLINE_KINDS[detectGoalType(goal)] || OFFLINE_KINDS.general;

const offlineLevel = (goal) => {
  const { heading, lead, example, tried } = offlineKind(goal);
  return {
    heading,
    lead,
    example,
    questions: [
      {
        question: `How much have you done on "${goal.title}" so far?`,
        multi: false,
        options: ["Nothing yet", "A little", "A fair amount", "A lot"],
      },
      { question: "What have you already done?", multi: true, options: tried },
    ],
    suggestedHoursPerDay: goal.estimatedDailyHours || 1,
  };
};

const offlineSmart = (goal) => {
  const { want, proof, done } = offlineKind(goal);
  return {
    heading: "What exactly do you want?",
    lead: "Clear and countable, so you always know how far you are.",
    questions: [
      { aspect: "specific", question: "What do you want out of it?", multi: false, options: want },
      { aspect: "measurable", question: "Which result would prove it?", multi: false, options: proof },
    ],
    doneOptions: done,
    suggestedWeeks: 12,
  };
};

const LEVEL_HOURS = { "Nothing yet": 200, "A little": 160, "A fair amount": 110, "A lot": 70 };
const offlineHours = (goal) => {
  const first = goal.levelAnswers?.[0]?.answers?.[0];
  return { totalHours: LEVEL_HOURS[first] || 150, reason: "A rough estimate from your level (no AI is set up)." };
};

// Phases longer than 5 weeks become monthly parts, with their topics shared out.
const monthly = (m) => {
  const parts = Math.ceil(m.weeks / 5);
  if (parts === 1) return [m];
  return Array.from({ length: parts }, (_, i) => {
    const items = m.items.slice(Math.floor((i * m.items.length) / parts), Math.floor(((i + 1) * m.items.length) / parts));
    return {
      ...m,
      title: `${m.title} (part ${i + 1})`.slice(0, 80),
      items: items.length ? items : m.items,
      weeks: Math.floor(((i + 1) * m.weeks) / parts) - Math.floor((i * m.weeks) / parts),
    };
  });
};

const offlineMilestones = (goal, { weeksAvailable }) => {
  const phases = templateRoadmap(goal, weeksAvailable * 7);
  const list = phases.map((p) => ({
    title: p.title.slice(0, 80),
    description: (p.description || p.title).slice(0, 240),
    items: (p.focus.length >= 2 ? p.focus : [...p.focus, "Practice"]).slice(0, 6),
    weeks: Math.max(1, Math.round(p.durationDays / 7)),
  }));
  const split = list.flatMap(monthly);
  // A long plan keeps its few long phases rather than more than 12 months.
  const months = split.length <= 12 ? split : list.map((m) => ({ ...m, weeks: Math.min(12, m.weeks) }));
  const milestones = months.map(({ weeks, ...m }) => ({
    ...m,
    estimatedWeeks: weeks,
    weeks: outlineFor({ title: m.title, items: m.items, estimatedWeeks: weeks }),
  }));
  const picked = (aspect) => (goal.smartAnswers || []).find((a) => a.aspect === aspect)?.answers.join(", ");
  return {
    smart: {
      specific: [goal.title, picked("specific")].filter(Boolean).join(": "),
      measurable: goal.doneLooksLike || picked("measurable") || "",
      achievable: `The plan starts from your level: ${(goal.levelAnswers?.[0]?.answers || ["where you are today"]).join(", ").toLowerCase()}.`,
      relevant: picked("relevant") || (goal.description || "").split("\n")[0].slice(0, 200),
    },
    milestones,
    firstWeek: { focus: milestones[0].weeks[0].focus.slice(0, 60), targets: milestones[0].items.slice(0, 3).map((i) => `Work through: ${i}`) },
  };
};

// ---- Calls ----------------------------------------------------------------

// What the AI knows about the goal so far.
export const goalBrief = (goal) => ({
  goal: goal.title,
  description: goal.description || "",
  level: (goal.levelAnswers || []).map((a) => `${a.question} ${a.answers.join(", ")}`),
  alreadyKnow: goal.startingLevel || "",
  targetAnswers: (goal.smartAnswers || []).map((a) => `${a.question} ${a.answers.join(", ")}`),
  doneLooksLike: goal.doneLooksLike || "",
});

export const levelQuestions = (goal, day) =>
  askOrFail(
    { userId: goal.user, day, kind: "intake", system: LEVEL_SYSTEM, input: { goal: goal.title, description: goal.description || "" }, schema: levelSchema },
    () => offlineLevel(goal),
  );

export const smartQuestions = (goal, day) => {
  const { goal: title, description, level, alreadyKnow } = goalBrief(goal);
  return askOrFail(
    { userId: goal.user, day, kind: "smart", system: SMART_SYSTEM, input: { goal: title, description, level, alreadyKnow }, schema: smartQuestionsSchema },
    () => offlineSmart(goal),
  );
};

export const estimateHours = (goal, day) =>
  askOrFail(
    { userId: goal.user, day, kind: "feasibility", system: HOURS_SYSTEM, input: goalBrief(goal), schema: hoursSchema },
    () => offlineHours(goal),
  );

export const proposeMilestones = (goal, day, { weeksAvailable, hoursPerWeek }) =>
  askOrFail(
    {
      userId: goal.user,
      day,
      kind: "milestones",
      system: MILESTONES_SYSTEM,
      input: { ...goalBrief(goal), weeksAvailable, hoursPerWeek, estimatedTotalHours: goal.feasibility?.totalHours || null },
      schema: milestonesSchema,
    },
    () => offlineMilestones(goal, { weeksAvailable }),
  );

// milestones: [{ id, title, description, topics, weeks }] -> their week outlines
export const planWeeks = (goal, day, milestones) =>
  askOrFail(
    { userId: goal.user, day, kind: "outline", system: PLAN_WEEKS_SYSTEM, input: { ...goalBrief(goal), milestones }, schema: weeksSchema },
    () => ({
      milestones: milestones.map((m) => ({ id: m.id, weeks: outlineFor({ title: m.title, items: m.topics, estimatedWeeks: m.weeks }) })),
    }),
  );

// One week's focus and targets, from the current milestone.
// Offline (or when the AI is busy): what the roadmap planned for this week,
// then the next topics not done yet.
export const offlineWeek = (input) => {
  const left = input.milestone.topics.filter((t) => !input.milestone.covered.includes(t));
  const topics = (left.length ? left : input.milestone.topics).slice(0, 3);
  const planned = input.plannedThisWeek;
  // What last week left open comes first.
  const open = (input.lastWeek?.targets || []).filter((t) => !t.done).map((t) => t.target);
  const targets = [
    ...open.slice(0, 2),
    ...(planned?.outcome ? [planned.outcome] : []),
    ...(topics.length >= 2 ? topics : [...topics, "Review the week"]).map((t) => (t === "Review the week" ? t : `Work through: ${t}`)),
  ];
  return {
    focus: (planned?.focus || topics[0] || input.milestone.title).slice(0, 60),
    targets: targets.slice(0, 3).map((t) => t.slice(0, 140)),
  };
};

export const proposeWeek = (goal, day, input) =>
  askOrFail(
    { userId: goal.user, day, kind: "weekplan", system: WEEK_SYSTEM, input, schema: z.object({ focus: week.shape.focus, targets: week.shape.targets }) },
    () => offlineWeek(input),
  );

// The review chat. With no AI set up it says so (nothing changes).
export const goalChat = (userId, day, input) =>
  askOrFail({ userId, day, kind: "goalchat", system: GOAL_CHAT_SYSTEM, input, schema: goalChatSchema, jsonSchema: goalChatJson }, () => ({
    reply:
      "The review chat needs an AI provider, and none is set up right now. You can still change milestones, weeks and the deadline yourself with Adjust plan.",
    proposal: null,
  }));

// input: { goal, weekFocus, task: { title, minutes, why }, todayTasks: [titles] }
export const swapTask = (userId, day, input, offline) =>
  askOrFail({ userId, day, kind: "swap", system: SWAP_SYSTEM, input, schema: swapSchema }, offline);

export { dayKey };
