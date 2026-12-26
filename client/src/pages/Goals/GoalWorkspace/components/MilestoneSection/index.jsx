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
const MilestoneSection = ({ goal, onGoalChange }) => {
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
    <div className={ui.card}>
      <h2 className={ui.cardTitle}>
        Milestones
        {goal.milestones.length > 0 && (
          <span className={ui.muted}>
            {done}/{goal.milestones.length} done
          </span>
        )}
      </h2>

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

              <div className={styles.title}>
                <p className={m.completed ? ui.done : undefined}>{m.title}</p>
                {m.dueDate && <span className={ui.muted}>{formatDate(m.dueDate)}</span>}
              </div>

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
          className={ui.input}
          placeholder="New milestone"
          aria-label="New milestone"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className={`${ui.input} ${styles.date}`}
          type="date"
          aria-label="Due date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
        <button className={ui.btnGhost} type="submit">
          Add
        </button>
      </form>

      {error && <p className={ui.error}>{error}</p>}
    </div>
  );
};

export default MilestoneSection;
