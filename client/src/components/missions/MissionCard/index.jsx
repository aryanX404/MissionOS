import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, RefreshCw, Plus } from "lucide-react";
import ui from "../../ui/ui.module.css";
import styles from "./MissionCard.module.css";
import ConfirmModal from "../../ui/ConfirmModal";
import { toggleTask, addTask, regenerateMission } from "../../../services/missionService";

// One goal's daily mission with its tasks.
// `onChange(updatedMission)` lets the parent update its own state/stats.
const MissionCard = ({ mission, onChange, showGoal = true }) => {
  const [newTask, setNewTask] = useState("");
  const [adding, setAdding] = useState(false); // is the "add task" input open?
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Wraps an API call: disables buttons while it runs and shows errors.
  const run = async (action) => {
    try {
      setBusy(true);
      setError("");
      onChange(await action());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = (task) => run(() => toggleTask(mission._id, task._id, !task.completed));

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    run(async () => {
      const updated = await addTask(mission._id, { title: newTask, minutes: 30 });
      setNewTask("");
      setAdding(false);
      return updated;
    });
  };

  const regenerate = () => {
    setConfirmReplace(false);
    run(() => regenerateMission(mission._id));
  };

  // Only ask first when there is progress to lose.
  const handleRegenerate = () => (done > 0 ? setConfirmReplace(true) : regenerate());

  const done = mission.tasks.filter((t) => t.completed).length;
  const goalTitle = showGoal && mission.goal?.title;

  return (
    <div className={styles.mission}>
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>
            {goalTitle ? <Link to={`/goals/${mission.goal._id}`}>{goalTitle}</Link> : mission.title}
          </h3>
          {goalTitle && <p className={styles.subtitle}>{mission.title}</p>}
        </div>

        <div className={styles.tools}>
          {mission.source === "openai" && <span className={ui.pill}>AI</span>}
          <span>
            {done}/{mission.tasks.length}
          </span>
          <button
            className={ui.iconBtn}
            onClick={handleRegenerate}
            disabled={busy}
            title="Suggest different tasks"
            aria-label="Suggest different tasks"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      <div className={ui.list}>
        {mission.tasks.map((task) => (
          <div key={task._id} className={ui.listItem}>
            <button
              className={task.completed ? ui.checked : ui.check}
              onClick={() => handleToggle(task)}
              disabled={busy}
              aria-label={`${task.title}: mark as ${task.completed ? "not done" : "done"}`}
            >
              {task.completed && <Check size={14} strokeWidth={3} />}
            </button>

            <div className={styles.taskText}>
              <span className={task.completed ? ui.done : undefined}>{task.title}</span>
              {task.reason && <small>{task.reason}</small>}
            </div>

            <span className={ui.muted}>{task.minutes} min</span>
          </div>
        ))}
      </div>

      {adding ? (
        <form className={styles.addRow} onSubmit={handleAdd}>
          <input
            className={ui.input}
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            placeholder="What else will you do today?"
            aria-label="New task"
            autoFocus
          />
          <button className={ui.btnGhost} type="submit" disabled={busy}>
            Add
          </button>
        </form>
      ) : (
        <button className={styles.addToggle} onClick={() => setAdding(true)}>
          <Plus size={16} /> Add task
        </button>
      )}

      {error && <p className={ui.error}>{error}</p>}

      <ConfirmModal
        isOpen={confirmReplace}
        title="Replace today's tasks?"
        message="You'll get new suggestions, but the tasks you already completed today will be lost."
        confirmText="Replace tasks"
        onConfirm={regenerate}
        onCancel={() => setConfirmReplace(false)}
      />
    </div>
  );
};

export default MissionCard;
