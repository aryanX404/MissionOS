import Habit from "../models/Habit.js";
import findOwned from "../utils/findOwned.js";
import pick from "../utils/pick.js";
import { dayKeyFrom, isDayKey, lastNDays } from "../utils/date.js";
import { habitStreak, longestStreak } from "../services/statsService.js";
import { httpError } from "../middlewares/errorMiddleware.js";

const HABIT_FIELDS = ["name", "description", "targetPerWeek", "archived"];

// Add computed stats to a habit before sending it to the client.
const withStats = (habit, today) => {
  const lastWeek = lastNDays(today, 7);
  const doneThisWeek = lastWeek.filter((d) => habit.completions.includes(d)).length;

  return {
    ...habit.toObject(),
    doneToday: habit.completions.includes(today),
    streak: habitStreak(habit, today),
    bestStreak: longestStreak(habit.completions),
    doneThisWeek,
    // Last 7 days as [{ day, done }] for the little week grid in the UI.
    week: lastWeek.map((day) => ({ day, done: habit.completions.includes(day) })),
  };
};

// GET /api/habits?day=
export const getHabits = async (req, res) => {
  const today = dayKeyFrom(req.query.day);
  const habits = await Habit.find({ user: req.user.id, archived: false }).sort({ createdAt: 1 });
  res.json(habits.map((h) => withStats(h, today)));
};

export const createHabit = async (req, res) => {
  const habit = await Habit.create({ ...pick(req.body, HABIT_FIELDS), user: req.user.id });
  res.status(201).json(withStats(habit, dayKeyFrom(req.body.day)));
};

export const updateHabit = async (req, res) => {
  const habit = await findOwned(Habit, req.params.id, req.user.id);
  habit.set(pick(req.body, HABIT_FIELDS));
  await habit.save();
  res.json(withStats(habit, dayKeyFrom(req.body.day)));
};

export const deleteHabit = async (req, res) => {
  const habit = await findOwned(Habit, req.params.id, req.user.id);
  await habit.deleteOne();
  res.json({ message: "Habit deleted.", id: habit._id });
};

// POST /api/habits/:id/toggle  { day, today }
// `day` is the day being ticked (can be any day of the last week),
// `today` is the user's current local day, used for the streak.
export const toggleHabit = async (req, res) => {
  const habit = await findOwned(Habit, req.params.id, req.user.id);
  const today = dayKeyFrom(req.body.today);
  const day = isDayKey(req.body.day) ? req.body.day : today;

  if (day > today) throw httpError(400, "You can't complete a habit in the future.");

  if (habit.completions.includes(day)) {
    habit.completions.pull(day);
  } else {
    habit.completions.push(day);
  }
  await habit.save();

  res.json(withStats(habit, today));
};
