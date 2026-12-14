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
    keywords: ["job", "internship", "interview", "career", "placement", "resume", "hired", "offer", "company", "engineer at"],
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

// Tasks per goal type. {focus} is replaced by the phase focus of the day.
// `share` is the fraction of the daily time budget the task gets.
const TASK_TEMPLATES = {
  exam: [
    { title: "Study: {focus}", reason: "Cover the topic before practising it.", share: 0.4 },
    { title: "Solve practice questions on {focus}", reason: "Marks come from solving, not reading.", share: 0.45 },
    { title: "Update your mistake log", reason: "Mistakes you write down are mistakes you stop repeating.", share: 0.15 },
  ],
  fitness: [
    { title: "Warm-up and mobility", reason: "Prevents injury and improves form.", share: 0.2 },
    { title: "Main session: {focus}", reason: "Today's training focus for this phase.", share: 0.6 },
    { title: "Cool down and log the session", reason: "Tracking shows progress you can't feel day to day.", share: 0.2 },
  ],
  project: [
    { title: "Plan today's slice of {focus}", reason: "A 10-minute plan saves an hour of wandering.", share: 0.15 },
    { title: "Build: {focus}", reason: "Shipping code is the only real progress on a project.", share: 0.65 },
    { title: "Commit, push and write a short dev log", reason: "Small commits make bugs easy to find later.", share: 0.2 },
  ],
  career: [
    { title: "Work on {focus}", reason: "This is the current bottleneck for your target role.", share: 0.6 },
    { title: "Apply or reach out to one person", reason: "Opportunities come from consistent outreach.", share: 0.25 },
    { title: "Note one thing you learned today", reason: "Great material for interviews and your resume.", share: 0.15 },
  ],
  learning: [
    { title: "Learn: {focus}", reason: "Understand the concept before using it.", share: 0.4 },
    { title: "Practice: apply {focus} in a small exercise", reason: "Doing it yourself is how it sticks.", share: 0.45 },
    { title: "Write 3 key takeaways", reason: "Explaining it in your own words exposes gaps.", share: 0.15 },
  ],
  general: [
    { title: "Work on: {focus}", reason: "Most important outcome for this phase.", share: 0.6 },
    { title: "Remove one blocker", reason: "Small obstacles quietly kill momentum.", share: 0.25 },
    { title: "Review progress and plan tomorrow", reason: "Closing the loop keeps tomorrow easy to start.", share: 0.15 },
  ],
};

// Used when the category alone tells us the type.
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
  // 1. Keywords in the title win, then the description
  //    ("Learn ROS 2" is learning, even if the description says "build a robot").
  const fromText =
    typeFromText(goal.title.toLowerCase()) ||
    typeFromText((goal.description || "").toLowerCase());
  if (fromText) return fromText;

  // 2. Otherwise use the category.
  return CATEGORY_TYPES[goal.category] || "general";
};

// totalDays: how many days the user has until the deadline.
export const templateRoadmap = (goal, totalDays) => {
  const type = detectGoalType(goal);
  const { phases, weights } = GOAL_TYPES[type];

  return phases.map((phase, i) => ({
    phase: i + 1,
    title: phase.title,
    description: phase.description,
    focus: phase.focus,
    durationDays: Math.max(3, Math.round(totalDays * weights[i])),
  }));
};

// context: { dayInPhase, yesterdayCompletion (0-100 or null) }
export const templateDailyMission = (goal, phase, context = {}) => {
  const type = detectGoalType(goal);
  const { dayInPhase = 0, yesterdayCompletion = null } = context;

  const focusList = phase.focus?.length ? phase.focus : [phase.title];
  // Rotate through the phase's focus topics, one per day.
  const focus = focusList[dayInPhase % focusList.length];

  let minutesBudget = Math.round((goal.estimatedDailyHours || 2) * 60);

  // Every 7th day of a phase is a lighter review day to avoid burnout.
  if (dayInPhase > 0 && (dayInPhase + 1) % 7 === 0) {
    return {
      title: `Review day: ${phase.title}`,
      tasks: [
        { title: `Review everything from this week on ${phase.title}`, reason: "Spaced review makes the week's work stick.", minutes: Math.round(minutesBudget * 0.5) },
        { title: "Plan next week's priorities", reason: "Start next week knowing exactly what to do.", minutes: 20 },
      ],
    };
  }

  const tasks = [];

  // Adapt: if yesterday went badly, lighten today and add a catch-up task.
  if (yesterdayCompletion !== null && yesterdayCompletion < 50) {
    minutesBudget = Math.round(minutesBudget * 0.75);
    tasks.push({
      title: "Catch up: finish one unfinished task from yesterday",
      reason: "Yesterday's mission was below 50%. A lighter day helps you get back on track.",
      minutes: 20,
    });
  }

  for (const template of TASK_TEMPLATES[type]) {
    tasks.push({
      title: template.title.replace("{focus}", focus),
      reason: template.reason,
      minutes: Math.max(10, Math.round(minutesBudget * template.share)),
    });
  }

  return {
    title: `${phase.title}: ${focus}`,
    tasks,
  };
};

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
        return `You have no mission today yet. Open a goal and generate its roadmap, then your daily mission appears on the dashboard.`;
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
      lines.push("Tomorrow's mission automatically gets lighter if today ends below 50%.");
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
        `Your strongest habit is "${best.name}" with a ${best.streak}-day streak.`,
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
      lines.push(`• Streak: ${streak} day${streak === 1 ? "" : "s"}.`);
      if (goals.length) lines.push(`• Active goals: ${goals.map((g) => `${g.title} ${g.progress}%`).join(", ")}.`);
      if (habits.length) lines.push(`• Habits done today: ${habits.filter((h) => h.doneToday).length}/${habits.length}.`);
      lines.push("Ask me \"what should I do today?\" for a focused plan.");
      return lines.join("\n");
    }
  }
};
