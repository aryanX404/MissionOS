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
