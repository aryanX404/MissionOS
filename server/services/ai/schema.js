// Example JSON shapes we ask the model to return.
// They are pasted into the prompt, and we validate the answer against them.

export const roadmapSchema = {
  roadmap: [
    {
      phase: 1,
      title: "Foundations",
      description: "What this phase achieves",
      focus: ["topic 1", "topic 2", "topic 3"],
      durationDays: 14,
    },
  ],
};

export const dailyMissionSchema = {
  title: "Short mission title",
  tasks: [
    {
      title: "Concrete task",
      reason: "Why it matters today",
      minutes: 45,
    },
  ],
};

// --- Validators: return true only if the AI answer has the shape we need ---

const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

export const isValidRoadmap = (data) =>
  Array.isArray(data?.roadmap) &&
  data.roadmap.length > 0 &&
  data.roadmap.every(
    (p) => isNonEmptyString(p.title) && Array.isArray(p.focus),
  );

export const isValidMission = (data) =>
  Array.isArray(data?.tasks) &&
  data.tasks.length > 0 &&
  data.tasks.every((t) => isNonEmptyString(t.title));

// One request per user per day: tasks for every active goal.
export const dailyPlanSchema = {
  plans: [
    {
      goalId: "id of the goal, copied from the input",
      tasks: [{ title: "Specific task for this goal", minutes: 40 }],
    },
  ],
};

// Checks the AI answer and returns { goalId: [{ title, minutes }] } for the
// goals it planned correctly. Goals missing or invalid are left out, so the
// caller can fall back to the offline planner for just those.
export const validateDailyPlan = (data, goalIds) => {
  const valid = {};
  if (!Array.isArray(data?.plans)) return valid;

  for (const plan of data.plans) {
    const id = String(plan?.goalId || "");
    if (!goalIds.includes(id) || valid[id] || !Array.isArray(plan.tasks)) continue;

    const tasks = plan.tasks
      .filter((t) => isNonEmptyString(t?.title))
      .map((t) => ({
        title: t.title.trim().slice(0, 140),
        minutes: Math.min(240, Math.max(5, Math.round(Number(t.minutes) || 30))),
      }))
      .slice(0, 4);

    if (tasks.length >= 1) valid[id] = tasks;
  }

  return valid;
};
