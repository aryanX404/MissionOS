// A goal still in setup: no plan running yet, so no daily tasks. Older goals
// in "review" keep their old roadmap running, so they aren't "in setup".
export const inSetup = (goal) => goal.planStatus !== "locked" && !goal.roadmapGenerated;
