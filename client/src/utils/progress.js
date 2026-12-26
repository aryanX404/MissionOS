// Goal progress from completed tasks. Same formula as the server
// (server/services/progressService.js); keep the two in step.
// phases: [{ phaseNumber, title, target }] sorted by phaseNumber.

export const computeProgress = (phases = [], tasksDone = 0) => {
  if (!phases.length) return { progress: 0, currentIndex: 0, phaseDone: 0, phaseTarget: 0 };

  const targets = phases.map((p) => p.target ?? 10);
  const total = targets.reduce((a, b) => a + b, 0);
  let left = Math.max(0, tasksDone);
  let currentIndex = phases.length - 1;
  let phaseDone = targets[currentIndex];

  for (let i = 0; i < targets.length; i += 1) {
    if (left < targets[i]) {
      currentIndex = i;
      phaseDone = left;
      break;
    }
    left -= targets[i];
  }

  return {
    progress: total ? Math.round((Math.min(tasksDone, total) / total) * 100) : 100,
    currentIndex,
    phaseDone,
    phaseTarget: targets[currentIndex],
    complete: tasksDone >= total,
  };
};

// "Phase 1 complete → Phase 2: Simulation", or "Phase 2: Simulation · 3/9 tasks".
export const phaseLine = (phases, tasksDone) => {
  if (!phases?.length) return "";
  const p = computeProgress(phases, tasksDone);
  const phase = phases[p.currentIndex];
  if (p.complete) return "Every phase complete";
  const label = `Phase ${phase.phaseNumber}: ${phase.title}`;
  if (p.currentIndex > 0 && p.phaseDone <= 3) return `Phase ${phases[p.currentIndex - 1].phaseNumber} complete → ${label}`;
  return `${label} · ${p.phaseDone}/${p.phaseTarget} tasks`;
};

// Roadmap documents from the API -> phases for computeProgress.
export const toPhases = (roadmap = []) =>
  [...roadmap]
    .sort((a, b) => a.phaseNumber - b.phaseNumber)
    .map((p) => ({
      phaseNumber: p.phaseNumber,
      title: p.title,
      target: p.targetTasks ?? Math.min(20, Math.max(6, Math.round((p.durationDays || 14) * 0.75))),
    }));
