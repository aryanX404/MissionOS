import { useState } from "react";
import { makeSyncQueue } from "../utils/syncQueue";
import { milestoneReached, withDay } from "../utils/habits";
import { updateHabitEverywhere } from "../utils/habitStore";
import { setHabitDone } from "../services/habitService";
import { showToast } from "../utils/toast";
import { todayKey } from "../utils/date";

// toggle(habit, day?) -> marks the habit done / not done on `day` (today by
// default). Instant, saved in the background, undone with a toast if saving
// fails. Shows a one-time toast when a streak reaches 7, 30 or 100.
const useHabitToggle = () => {
  const [queue] = useState(makeSyncQueue);

  return (habit, day = todayKey()) => {
    const was = habit.completions.includes(day);
    const next = withDay(habit, day, !was);
    updateHabitEverywhere(habit._id, () => next);

    const milestone = milestoneReached(habit, next);
    if (milestone) showToast(milestone);

    queue.set(
      `${habit._id}:${day}`,
      was,
      !was,
      (done) => setHabitDone(habit._id, day, done),
      (saved, err) => {
        updateHabitEverywhere(habit._id, (h) => withDay(h, day, saved));
        showToast(`Couldn't save "${habit.name}". ${err.message}`);
      },
    );
  };
};

export default useHabitToggle;
