import { useState } from "react";
import styles from "./Dashboard.module.css";
import { setTaskStatus, saveDayNote } from "../../services/missionService";
import { showToast } from "../../utils/toast";
import { statusOf } from "../../utils/tasks";

// After 20:00: the tasks still open, each with "Move to tomorrow" or "Skip"
// (the planner sees which), and one optional line about the day.
const EndOfDay = ({ day, missions, note, onMissionChange, setData }) => {
  const [text, setText] = useState(note || "");
  const [saved, setSaved] = useState(note || "");

  const left = missions.flatMap((m) =>
    m.tasks.filter((t) => statusOf(t) === "todo").map((task) => ({ task, mission: m })),
  );

  const setStatus = async (mission, task, status) => {
    const change = (value) =>
      onMissionChange(mission._id, (m) => ({
        ...m,
        tasks: m.tasks.map((t) => (t._id === task._id ? { ...t, status: value, completed: false } : t)),
      }));
    change(status);
    try {
      await setTaskStatus(mission._id, task._id, status);
    } catch (err) {
      change("todo");
      showToast(`Couldn't save that change. ${err.message}`);
    }
  };

  const saveNote = async () => {
    const value = text.trim();
    if (value === saved) return;
    try {
      await saveDayNote(day, value);
      setSaved(value);
      setData((prev) => ({ ...prev, note: value }));
      showToast("Saved. Tomorrow's plan will take it into account.");
    } catch (err) {
      showToast(`Couldn't save your note. ${err.message}`);
    }
  };

  return (
    <section className={styles.endOfDay} aria-labelledby="end-of-day">
      <h2 id="end-of-day" className={styles.endTitle}>
        End of day
      </h2>

      {left.length > 0 && (
        <ul className={styles.leftList}>
          {left.map(({ task, mission }) => (
            <li key={task._id} className={styles.leftRow}>
              <span className={styles.leftText}>
                {task.title}
                <span className={styles.leftGoal}>{mission.goal.title}</span>
              </span>
              <span className={styles.leftActions}>
                <button className={styles.textBtn} onClick={() => setStatus(mission, task, "moved")}>
                  Move to tomorrow
                </button>
                <button className={styles.textBtn} onClick={() => setStatus(mission, task, "skipped")}>
                  Skip
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form
        className={styles.noteRow}
        onSubmit={(e) => {
          e.preventDefault();
          saveNote();
        }}
      >
        <label htmlFor="day-note" className={styles.noteLabel}>
          How did today go? <span className={styles.optional}>(optional)</span>
        </label>
        <input
          id="day-note"
          className={styles.noteInput}
          value={text}
          maxLength={280}
          onChange={(e) => setText(e.target.value)}
          onBlur={saveNote}
          placeholder="One line, e.g. too tired after class"
        />
      </form>
    </section>
  );
};

export default EndOfDay;
