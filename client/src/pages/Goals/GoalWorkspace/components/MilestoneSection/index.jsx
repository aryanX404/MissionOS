import { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import styles from "./MilestoneSection.module.css";
import ui from "../../../../../components/ui/ui.module.css";
import { formatDate } from "../../../../../utils/date";
import {
  addMilestone,
  updateMilestone,
  deleteMilestone,
} from "../../../../../services/goalService";

// Milestones are checkpoints. When a goal has milestones,
// its progress = completed milestones / all milestones.
const MilestoneSection = ({ goal, onGoalChange, inputRef }) => {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");

  // Every endpoint returns the updated goal, so the parent just replaces it.
  const run = async (action) => {
    try {
      setError("");
      onGoalChange(await action());
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    run(async () => {
      const updated = await addMilestone(goal._id, { title, dueDate: dueDate || null });
      setTitle("");
      setDueDate("");
      return updated;
    });
  };

  const done = goal.milestones.filter((m) => m.completed).length;

  return (
    <div className={styles.card}>
      <div className={ui.spread}>
        <h2>Milestones</h2>
        {goal.milestones.length > 0 && (
          <span className={ui.muted}>
            {done}/{goal.milestones.length} done
          </span>
        )}
      </div>

      {goal.milestones.length === 0 ? (
        <p className={styles.empty}>
          No milestones yet. Add one below, or generate a roadmap to create one per phase.
        </p>
      ) : (
        <div className={ui.list}>
          {goal.milestones.map((m) => (
            <div key={m._id} className={ui.listItem}>
              <button
                className={m.completed ? ui.checked : ui.check}
                onClick={() => run(() => updateMilestone(goal._id, m._id, { completed: !m.completed }))}
                aria-label="Toggle milestone"
              >
                {m.completed && <Check size={14} strokeWidth={3} />}
              </button>

              <span className={`${styles.title} ${m.completed ? ui.done : ""}`}>{m.title}</span>

              {m.dueDate && <span className={ui.muted}>{formatDate(m.dueDate)}</span>}

              <button
                className={ui.iconBtn}
                onClick={() => run(() => deleteMilestone(goal._id, m._id))}
                aria-label="Delete milestone"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <form className={styles.addForm} onSubmit={handleAdd}>
        <input
          ref={inputRef}
          className={ui.input}
          placeholder="New milestone..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className={`${ui.input} ${styles.date}`}
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
        <button className={ui.btn} type="submit">
          Add
        </button>
      </form>

      {error && <p className={ui.error}>{error}</p>}
    </div>
  );
};

export default MilestoneSection;
