import { DOMAIN_TASKS, domainPhaseTitles, findDomain, findTopic } from "./domains.js";

// ---------------------------------------------------------------------------
// Template planner: the free, offline "AI".
//
// It does not call any API. It reads the goal's text, guesses what kind of
// goal it is (learning, exam, fitness, project, career...), and fills in
// hand-written templates. Good enough to make the app fully usable without
// an OpenAI key, and every function returns the same shape as the OpenAI one.
// ---------------------------------------------------------------------------

const GOAL_TYPES = {
  exam: {
    keywords: ["exam", "gate", "jee", "neet", "test", "semester", "cgpa", "gpa", "grade", "marks", "jlpt", "ielts", "toefl"],
    phases: [
      { title: "Syllabus Mapping", description: "Collect the syllabus, past papers and resources. Find your weak areas.", focus: ["Syllabus breakdown", "Past paper analysis", "Weak-topic list"] },
      { title: "Core Concepts", description: "Cover every topic once, with notes and short practice sets.", focus: ["High-weightage topics", "Concept notes", "Topic-wise practice"] },
      { title: "Practice & Speed", description: "Solve full sections under time limits and fix recurring mistakes.", focus: ["Timed practice", "Mistake log", "Formula revision"] },
      { title: "Mock Tests & Revision", description: "Full mock tests, final revision and rest before the exam.", focus: ["Full mock tests", "Final revision", "Exam strategy"] },
    ],
    weights: [0.15, 0.4, 0.3, 0.15],
  },

  fitness: {
    keywords: ["run", "marathon", "gym", "weight", "fitness", "workout", "muscle", "fat", "kg", "push-up", "pushup", "yoga", "health", "diet", "sleep", "football", "cricket", "swim"],
    phases: [
      { title: "Build the Base", description: "Create a routine you can sustain. Focus on form and consistency.", focus: ["Mobility & form", "Light cardio", "Sleep routine"] },
      { title: "Progressive Load", description: "Increase intensity a little every week.", focus: ["Strength training", "Endurance", "Nutrition tracking"] },
      { title: "Performance", description: "Push towards the target with structured hard sessions.", focus: ["Intervals", "Skill drills", "Recovery"] },
      { title: "Peak & Maintain", description: "Hit the target and lock in habits that keep it.", focus: ["Target attempt", "Maintenance plan", "Recovery"] },
    ],
    weights: [0.25, 0.35, 0.25, 0.15],
  },

  project: {
    keywords: ["build", "project", "app", "website", "startup", "launch", "portfolio", "robot", "prototype", "product", "game", "open source"],
    phases: [
      { title: "Research & Scope", description: "Define the problem, the features of version 1, and the tech stack.", focus: ["Requirements", "Tech stack choice", "Architecture sketch"] },
      { title: "Build the Core", description: "Implement the smallest version that works end to end.", focus: ["Core feature", "Data model", "Basic UI"] },
      { title: "Extend & Test", description: "Add the remaining features and test them properly.", focus: ["Secondary features", "Testing", "Bug fixing"] },
      { title: "Polish & Ship", description: "Clean up, document and release it.", focus: ["Documentation", "Deployment", "Demo & feedback"] },
    ],
    weights: [0.15, 0.4, 0.3, 0.15],
  },

  career: {
    keywords: ["job", "internship", "interview", "career", "placement", "resume", "hired", "offer", "company", "become", "engineer", "developer", "designer", "scientist"],
    phases: [
      { title: "Target & Gap Analysis", description: "Pick target roles and list the skills they ask for.", focus: ["Target roles", "Skill gap list", "Resume draft"] },
      { title: "Skill Building", description: "Close the most important skill gaps with projects.", focus: ["Core skills", "Portfolio project", "DSA / fundamentals"] },
      { title: "Applications", description: "Apply consistently and network with people in the field.", focus: ["Applications", "Networking", "Resume tailoring"] },
      { title: "Interview Prep", description: "Practice interviews until answers feel natural.", focus: ["Mock interviews", "Project storytelling", "Follow-ups"] },
    ],
    weights: [0.15, 0.4, 0.25, 0.2],
  },

  learning: {
    keywords: ["learn", "master", "course", "language", "programming", "python", "c++", "javascript", "ros", "japanese", "telugu", "skill", "study", "understand", "matlab", "solidworks", "read"],
    phases: [
      { title: "Fundamentals", description: "Learn the core concepts and vocabulary of the subject.", focus: ["Core concepts", "Key terminology", "Guided examples"] },
      { title: "Guided Practice", description: "Apply each concept through small exercises.", focus: ["Exercises", "Small projects", "Note-taking"] },
      { title: "Applied Projects", description: "Combine concepts in bigger, real-world tasks.", focus: ["Real-world project", "Problem solving", "Debugging"] },
      { title: "Mastery & Review", description: "Fill gaps, revise, and teach what you learned.", focus: ["Revision", "Teach-back", "Advanced topics"] },
    ],
    weights: [0.25, 0.3, 0.3, 0.15],
  },

  general: {
    keywords: [],
    phases: [
      { title: "Plan & Prepare", description: "Break the goal into clear outcomes and gather what you need.", focus: ["Define outcomes", "Resources", "First steps"] },
      { title: "Build Momentum", description: "Make daily progress on the most important outcome.", focus: ["Main outcome", "Daily progress", "Track results"] },
      { title: "Push Forward", description: "Tackle the harder parts and remove blockers.", focus: ["Hard parts", "Remove blockers", "Get feedback"] },
      { title: "Finish Strong", description: "Complete, review and celebrate.", focus: ["Final push", "Review", "Next goal"] },
    ],
    weights: [0.2, 0.35, 0.3, 0.15],
  },
};

// Used when the title and description don't tell us the type.
const CATEGORY_TYPES = {
  academics: "exam",
  career: "career",
  projects: "project",
  sports: "fitness",
  health: "fitness",
};

// True if `word` appears at the start of a word in `text`.
// ("app" matches "app" and "apps", but not "happy".)
const hasWord = (text, word) => {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z])${escaped}`).test(text);
};

// Checked in this order: the more specific types first
// ("robotics internship" is a career goal, not a project).
const TYPE_ORDER = ["exam", "career", "fitness", "project", "learning"];

const typeFromText = (text) =>
  TYPE_ORDER.find((type) => GOAL_TYPES[type].keywords.some((word) => hasWord(text, word))) || null;

export const detectGoalType = (goal) => {
  // Keywords in the title win, then the description, then the (hidden) category.
  const fromText =
    typeFromText(goal.title.toLowerCase()) ||
    typeFromText((goal.description || "").toLowerCase());
  if (fromText) return fromText;

  return CATEGORY_TYPES[goal.category] || "general";
};

// Phase-title lists of every roadmap the offline planner has produced, to spot
// roadmaps made by an older version (see missionService.currentPhaseFor).
export const KNOWN_TEMPLATE_TITLES = new Set([
  ...Object.values(GOAL_TYPES).map((g) => g.phases.map((p) => p.title).join("|")),
  ...domainPhaseTitles(),
]);

// Daily tasks per goal type, filled with words from the goal itself.
//   {focus}   today's topic (from the description, or the phase focus)
//   {subject} what the goal is about, from its title ("Robotics Engineer")
// `share` is the fraction of the daily time budget the task gets.
const TASK_TEMPLATES = {
  exam: [
    { title: "Study {focus} for {subject} and make one page of notes", share: 0.4 },
    { title: "Solve 10 practice questions on {focus}", share: 0.45 },
    { title: "Go through today's mistakes on {focus}", share: 0.15 },
  ],
  fitness: [
    { title: "Warm up and mobility before training", share: 0.15 },
    { title: "{subject} session: {focus}", share: 0.65 },
    { title: "Log today's {subject} session (time, distance or reps)", share: 0.2 },
  ],
  project: [
    { title: "Write the next 3 concrete steps for {focus}", share: 0.15 },
    { title: "Build {focus} for {subject}", share: 0.65 },
    { title: "Test today's work on {focus} and list what to fix", share: 0.2 },
  ],
  career: [
    { title: "{focus}: one focused session for {subject}", share: 0.6 },
    { title: "Read 2 {subject} job posts and note the skills they ask for", share: 0.2 },
    { title: "Add today's {focus} work to your portfolio notes", share: 0.2 },
  ],
  learning: [
    { title: "Learn {focus}: one tutorial or chapter", share: 0.4 },
    { title: "Practice {focus} in a small exercise", share: 0.45 },
    { title: "Write 3 things you learned about {focus}", share: 0.15 },
  ],
  general: [
    { title: "Work on {focus} for {subject}", share: 0.6 },
    { title: "Do the smallest next step on {focus}", share: 0.25 },
    { title: "Note today's progress on {subject} and plan tomorrow", share: 0.15 },
  ],
};

// Words at the start of a title or topic that say nothing about the subject.
const LEADING_FILLER =
  /^(?:(?:i\s+want\s+to|to|be|become|becoming|learn|learning|study|master|get|getting|land|crack|clear|pass|build|make|do|finish|complete|achieve|improve|start|know|understand|practice|practise|run|a|an|the|my|first|good|better)\s+)+/i;

const tidy = (text) => {
  const cleaned = text.replace(/\s+/g, " ").trim().replace(LEADING_FILLER, "").replace(/[.!]+$/, "").trim();
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : "";
};

// What the goal is about: "Become a Robotics Engineer" -> "Robotics Engineer".
export const goalSubject = (goal) => tidy(goal.title) || goal.title;

// Short topics from "what does success look like":
// "Know ROS 2 and Python, build 2 robot projects" -> ["ROS 2", "Python", "2 robot projects"]
export const goalTopics = (goal) => {
  let text = goal.description || "";
  // "Get a robotics job: know ROS 2 and Python" -> the part after the colon
  // lists the real topics; the part before is a summary.
  const colon = text.indexOf(":");
  if (colon > 0 && text.slice(colon + 1).trim().length > 3) text = text.slice(colon + 1);
  const seen = new Set();
  return text
    .split(/[,;\n•]|\band\b|\.\s/i)
    .map(tidy)
    .filter((t) => t.length >= 2 && t.length <= 50 && t.split(" ").length <= 6)
    .filter((t) => {
      const key = t.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
};

// The description topics that belong to phase `phaseNumber` of `phaseCount`.
const topicsForPhase = (topics, phaseNumber, phaseCount) => {
  if (!topics.length) return [];
  const per = Math.ceil(topics.length / Math.max(1, phaseCount));
  const slice = topics.slice((phaseNumber - 1) * per, phaseNumber * per);
  return slice.length ? slice : topics.slice(-per);
};

const fill = (template, values) =>
  template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");

// totalDays: how many days the user has until the deadline.
export const templateRoadmap = (goal, totalDays) => {
  const domain = findDomain(goal);
  if (domain) {
    const share = 1 / domain.phases.length;
    return domain.phases.map((phase, i) => ({
      phase: i + 1,
      title: phase.title,
      description: phase.description,
      focus: phase.topics.map((tp) => tp.name),
      durationDays: Math.max(3, Math.round(totalDays * share)),
    }));
  }

  const type = detectGoalType(goal);
  const { phases, weights } = GOAL_TYPES[type];
  // For fitness goals the description is a target ("under 2 hours"), not a topic.
  const topics = type === "fitness" ? [] : goalTopics(goal);
  const subject = goalSubject(goal);

  return phases.map((phase, i) => {
    const own = topicsForPhase(topics, i + 1, phases.length);
    return {
      phase: i + 1,
      title: phase.title,
      description: `${phase.description} Goal: ${subject}.`,
      // The goal's own topics first, then one general focus for this phase.
      focus: [...own, phase.focus[0]].slice(0, 5),
      durationDays: Math.max(3, Math.round(totalDays * weights[i])),
    };
  });
};

// A task skipped or missed on 2 days comes back smaller.
export const smallerVersion = (task) => ({
  title: `First step only: ${task.title.replace(/^First step only:\s*/i, "")}`,
  minutes: Math.max(10, Math.min(20, Math.round((task.minutes || 30) / 10) * 5)),
  carryCount: (task.carryCount || 0) + 1,
  skipCount: 0,
});

// Used by the older planner only; the daily plan carries tasks over in
// services/dailyPlanService.js.
// Unfinished tasks from yesterday come back first.
// `yesterday`: [{ title, minutes, status, carryCount, skipCount }]
export const carryOver = (yesterday = []) =>
  yesterday
    .filter((t) => t.status !== "done")
    .slice(0, 2)
    .map((t) => {
      // Counts every day the task was skipped or left untouched
      // (moving it to tomorrow on purpose doesn't count).
      const skipCount = (t.skipCount || 0) + (t.status === "moved" ? 0 : 1);
      if (skipCount >= 2) return smallerVersion(t);
      return {
        title: t.title,
        minutes: t.minutes || 30,
        carryCount: (t.carryCount || 0) + 1,
        skipCount,
      };
    });

// Keep the total within the daily budget.
// Tasks come in priority order (carried-over first): drop from the end
// until they fit, then shrink what's left if one task alone is too long.
export const fitToBudget = (tasks, budgetMinutes) => {
  const sum = (list) => list.reduce((total, t) => total + t.minutes, 0);
  const list = [...tasks];
  while (list.length > 1 && sum(list) > budgetMinutes) list.pop();
  const total = sum(list);
  if (total <= budgetMinutes) return list;
  const scale = budgetMinutes / total;
  return list.map((t) => ({ ...t, minutes: Math.max(5, Math.round((t.minutes * scale) / 5) * 5) }));
};

// One goal's tasks for today, without any API.
// ctx: { phase, phaseCount, dayInPhase, yesterday: [tasks] }
export const templateGoalTasks = (goal, ctx = {}) => {
  const { phase, phaseCount = 4, dayInPhase = 0, yesterday = [] } = ctx;
  const type = detectGoalType(goal);
  const subject = goalSubject(goal);
  const budget = Math.round((goal.estimatedDailyHours || 2) * 60);
  const domain = findDomain(goal);

  // Today's topic: the goal's own topics for this phase, else the phase focus.
  // With a known domain, the phase's own topics are the curriculum.
  const topics = type === "fitness" || domain ? [] : goalTopics(goal);
  const phaseTopics = topicsForPhase(topics, phase?.phaseNumber || 1, phaseCount);
  const focusList = [...new Set([...phaseTopics, ...(phase?.focus || [])])];
  if (!focusList.length) focusList.push(subject);
  const focus = focusList[dayInPhase % focusList.length];

  const carried = carryOver(yesterday);
  const carriedMinutes = carried.reduce((sum, t) => sum + t.minutes, 0);
  const freshBudget = Math.max(30, budget - carriedMinutes);

  // 2-4 tasks in total: carried ones first, then fresh ones.
  const freshCount = Math.max(2 - carried.length, Math.min(3, 4 - carried.length));
  const carriedTitles = new Set(carried.map((t) => t.title.toLowerCase()));
  // A known domain (robotics, SQL, a language...) gives concrete tasks per topic.
  const templates = domain
    ? DOMAIN_TASKS[domain.kind].map((d) => ({ title: d.title(findTopic(domain, focus), domain), share: d.share }))
    : TASK_TEMPLATES[type].map((d) => ({ title: fill(d.title, { focus, subject }), share: d.share }));
  const fresh = templates
    .map((t) => ({
      title: t.title,
      minutes: Math.max(10, Math.round((freshBudget * t.share) / 5) * 5),
    }))
    .filter((t) => !carriedTitles.has(t.title.toLowerCase()))
    .slice(0, freshCount);

  return {
    title: `${phase?.title || "Today"}: ${focus}`,
    tasks: fitToBudget([...carried, ...fresh], budget),
  };
};

// Kept for older callers: same shape as before ({ title, tasks }).
export const templateDailyMission = (goal, phase, context = {}) =>
  templateGoalTasks(goal, { ...context, phase });

// ---------------------------------------------------------------------------
// Coach: picks an "intent" from keywords, then answers with real user data.
// ---------------------------------------------------------------------------

const INTENTS = [
  { name: "behind", words: ["behind", "late", "missed", "procrastinat", "lazy", "can't focus", "cant focus", "distract"] },
  { name: "motivation", words: ["motivat", "tired", "give up", "bored", "demotivat", "unmotivated", "burn"] },
  { name: "plan", words: ["plan", "today", "what should", "next", "priorit", "schedule", "focus on"] },
  { name: "habits", words: ["habit", "streak", "routine", "consisten"] },
  { name: "finance", words: ["money", "spend", "budget", "save", "expense", "finance"] },
  { name: "mood", words: ["stress", "anxious", "sad", "overwhelm", "mood", "feel"] },
  { name: "progress", words: ["progress", "how am i", "how am i doing", "status", "report", "review"] },
];

const detectIntent = (message) => {
  const text = message.toLowerCase();
  return INTENTS.find((i) => i.words.some((w) => text.includes(w)))?.name || "progress";
};

const formatList = (items) => items.map((item) => `• ${item}`).join("\n");

// snapshot comes from services/coachContext.js
export const templateCoachReply = (snapshot, message) => {
  const intent = detectIntent(message);
  const { name, goals, today, streak, habits, finance, mood } = snapshot;

  const pendingTasks = today.tasks.filter((t) => !t.completed);
  const topGoal = goals[0];

  switch (intent) {
    case "plan": {
      if (pendingTasks.length === 0 && today.total > 0) {
        return `All ${today.total} tasks are done for today, ${name}. Use the extra time for a short review, or rest. Recovery is part of the plan.`;
      }
      if (pendingTasks.length === 0) {
        return goals.length
          ? `Today's plan comes at 05:00. Open Today to make it now.`
          : `You have no goals yet. Add one on the Goals page and your tasks appear on Today.`;
      }
      return `Here is your focus for today, in order:\n${formatList(
        pendingTasks.slice(0, 4).map((t) => `${t.title} (${t.minutes} min)`),
      )}\nStart with the first one right now, for just 25 minutes.`;
    }

    case "behind": {
      const behind = goals.filter((g) => g.behindSchedule);
      const lines = [
        "Falling behind is normal. The fix is a smaller next step, not a bigger effort.",
      ];
      if (behind.length) {
        lines.push(
          `Goals behind schedule: ${behind.map((g) => `${g.title} (${g.progress}%)`).join(", ")}.`,
        );
      }
      if (pendingTasks.length) {
        lines.push(`Do only this next: "${pendingTasks[0].title}". Set a 25-minute timer and silence your phone.`);
      }
      lines.push("Unfinished tasks come back tomorrow, and a task you skip twice gets split into a smaller first step.");
      return lines.join(" ");
    }

    case "motivation": {
      const lines = [`${name}, motivation follows action, not the other way round.`];
      if (streak > 0) lines.push(`You are on a ${streak}-day streak. Protecting it only needs one completed task today.`);
      if (topGoal) lines.push(`Remember why you started "${topGoal.title}". You're already ${topGoal.progress}% of the way.`);
      lines.push("Pick the smallest task on your list and finish it in the next 15 minutes.");
      return lines.join(" ");
    }

    case "habits": {
      if (!habits.length) return "You don't track any habits yet. Start with one tiny habit (2 minutes a day) on the Habits page, and build from there.";
      const best = [...habits].sort((a, b) => b.streak - a.streak)[0];
      const notDone = habits.filter((h) => !h.doneToday).map((h) => h.name);
      return [
        `Your strongest habit is "${best.name}" with a ${best.streak}-${best.streakUnit || "day"} streak.`,
        notDone.length ? `Still open today: ${notDone.join(", ")}.` : "Every habit is done for today. Nice.",
        "Tip: attach a weak habit to a strong one (\"after X, I do Y\").",
      ].join(" ");
    }

    case "finance": {
      const { spent, income, budget, currency, topCategory } = finance;
      const lines = [`This month you spent ${currency} ${spent.toFixed(0)} and earned ${currency} ${income.toFixed(0)}.`];
      if (budget > 0) {
        const pct = Math.round((spent / budget) * 100);
        lines.push(`That is ${pct}% of your ${currency} ${budget} budget.`);
        if (pct > 90) lines.push("You are close to the limit, so pause non-essential spending.");
      } else {
        lines.push("Set a monthly budget in Settings to get warnings before you overspend.");
      }
      if (topCategory) lines.push(`Your biggest category is ${topCategory}.`);
      return lines.join(" ");
    }

    case "mood": {
      const lines = ["Thanks for sharing that."];
      if (mood.average !== null) lines.push(`Your average journal mood this week is ${mood.average}/5.`);
      lines.push(
        "Try this: write down everything on your mind in the Journal, then pick just one task for the next hour. Sleep, a short walk and water help more than they sound.",
      );
      lines.push("If you feel overwhelmed for a long time, talk to someone you trust.");
      return lines.join(" ");
    }

    default: {
      const lines = [`Status report for ${name}:`];
      lines.push(`• Today: ${today.done}/${today.total} tasks done (${today.percentage}%).`);
      lines.push(`• Streak: ${streak} day${streak === 1 ? "" : "s"} (any task or habit done counts).`);
      if (goals.length) lines.push(`• Active goals: ${goals.map((g) => `${g.title} ${g.progress}%`).join(", ")}.`);
      if (habits.length) {
        // Slipping: tracked for 4+ days and done on less than half the days it should be.
        const missed = habits.filter(
          (h) => (h.daysTracked ?? 7) >= 4 && h.doneLast7 < 0.5 * (h.daysTracked ?? 7) * ((h.targetPerWeek || 7) / 7),
        );
        lines.push(`• Habits today: ${habits.filter((h) => h.doneToday).length}/${habits.length} done.`);
        if (missed.length) lines.push(`• Slipping: ${missed.map((h) => `${h.name} (${h.doneLast7} of the last 7 days)`).join(", ")}.`);
      }
      lines.push("Ask me \"what should I do today?\" for a focused plan.");
      return lines.join("\n");
    }
  }
};
