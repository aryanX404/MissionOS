import Habit from "../models/Habit.js";
import pick from "../utils/pick.js";
import { dayKeyFrom, isDayKey } from "../utils/date.js";
import { habitStats } from "../services/habitStats.js";
import { startTimer } from "../utils/timing.js";
import { httpError } from "../middlewares/errorMiddleware.js";

const HABIT_FIELDS = ["name", "description", "targetPerWeek", "timeOfDay", "archived"];

// GET /api/habits?day=
export const getHabits = async (req, res) => {
  const today = dayKeyFrom(req.query.day);
  const habits = await Habit.find({ user: req.user._id, archived: false }).sort({ createdAt: 1 }).lean();
  res.json(habits.map((h) => habitStats(h, today)));
};

export const createHabit = async (req, res) => {
  const habit = await Habit.create({ ...pick(req.body, HABIT_FIELDS), user: req.user._id });
  res.status(201).json(habitStats(habit.toObject(), dayKeyFrom(req.body.day)));
};

// PATCH /api/habits/:id  { name, description, targetPerWeek, archived }
// (archived: true hides it; the client uses that for "delete" with undo)
export const updateHabit = async (req, res) => {
  const habit = await Habit.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: pick(req.body, HABIT_FIELDS) },
    { new: true, runValidators: true },
  ).lean();
  if (!habit) throw httpError(404, "Habit not found.");
  res.json(habitStats(habit, dayKeyFrom(req.body.day)));
};

export const deleteHabit = async (req, res) => {
  const result = await Habit.deleteOne({ _id: req.params.id, user: req.user._id });
  if (result.deletedCount === 0) throw httpError(404, "Habit not found.");
  res.json({ ok: true, id: req.params.id });
};

// POST /api/habits/:id/toggle  { day, today, done }
// `day` is the day being set (any day of the last week), `today` the user's
// local day. `done: true/false` sets it (safe to repeat); without it, it flips.
// One atomic update; the response has the fresh streaks.
export const toggleHabit = async (req, res) => {
  const timer = startTimer(res, "habit");
  const today = dayKeyFrom(req.body.today);
  const day = isDayKey(req.body.day) ? req.body.day : today;
  if (day > today) throw httpError(400, "You can't complete a habit in the future.");

  const filter = { _id: req.params.id, user: req.user._id };
  let done = req.body.done;
  if (typeof done !== "boolean") {
    const current = await timer.step("read", Habit.findOne(filter, { completions: 1 }).lean());
    if (!current) throw httpError(404, "Habit not found.");
    done = !current.completions.includes(day);
  }

  const habit = await timer.step(
    "db-update",
    Habit.findOneAndUpdate(filter, done ? { $addToSet: { completions: day } } : { $pull: { completions: day } }, {
      new: true,
    }).lean(),
  );
  if (!habit) throw httpError(404, "Habit not found.");

  timer.done();
  res.json(habitStats(habit, today));
};
