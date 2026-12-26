export const GOAL_CATEGORIES = [
  {
    id: "longTerm",
    title: "Long Term",
    singular: "Long Term Goal",
    description: "Define the goals that shape your future and track your progress over months or years.",
  },
  {
    id: "academics",
    title: "Academics",
    singular: "Academic Goal",
    description: "Exams, grades, courses and anything you want to achieve at university.",
  },
  {
    id: "career",
    title: "Career",
    singular: "Career Goal",
    description: "Internships, jobs, interviews and the skills that get you there.",
  },
  {
    id: "projects",
    title: "Projects",
    singular: "Project",
    description: "Things you want to build: apps, robots, designs and open-source work.",
  },
  {
    id: "sports",
    title: "Sports",
    singular: "Sports Goal",
    description: "Training targets, competitions and skills for the sports you play.",
  },
  {
    id: "health",
    title: "Health & Fitness",
    singular: "Health Goal",
    description: "Fitness, sleep, nutrition and everything that keeps your body running.",
  },
  {
    id: "personal",
    title: "Personal Development",
    singular: "Personal Goal",
    description: "Languages, reading, mindset and the person you want to become.",
  },
];

export const getCategory = (id) =>
  GOAL_CATEGORIES.find((c) => c.id === id) || GOAL_CATEGORIES[0];

export const GOAL_STATUSES = ["active", "paused", "completed", "archived"];
