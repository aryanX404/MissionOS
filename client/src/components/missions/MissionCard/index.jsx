import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, RefreshCw, Plus } from "lucide-react";
import ui from "../../ui/ui.module.css";
import styles from "./MissionCard.module.css";
import ProgressBar from "../../ui/ProgressBar";
import { toggleTask, addTask, regenerateMission } from "../../../services/missionService";

// One goal's daily mission with its tasks.
// `onChange(updatedMission)` lets the parent update its own state/stats.
const MissionCard = ({ mission, onChange, showGoal = true }) => {
  const navigate = useNavigate();
  const [newTask, setNewTask] = useState("");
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
      return updated;
    });
  };

  const handleRegenerate = () => {
    const hasProgress = mission.tasks.some((t) => t.completed);
    if (hasProgress && !window.confirm("Replace today's tasks? Completed tasks will be lost.")) return;
    run(() => regenerateMission(mission._id));
  };

  return (
    <div className={styles.mission}>
      <div className={ui.spread}>
        <div>
          {showGoal && mission.goal?.title && (
            <button className={styles.goalLink} onClick={() => navigate(`/goals/${mission.goal._id}`)}>
              {mission.goal.title}
            </button>
          )}
          <h3 className={styles.title}>{mission.title}</h3>
        </div>

        <div className={ui.row}>
          <span className={mission.source === "openai" ? ui.pill : ui.pillMuted}>
            {mission.source === "openai" ? "AI" : "Planner"}
          </span>
          <button
            className={`${ui.btnGhost} ${ui.small}`}
            onClick={handleRegenerate}
            disabled={busy}
            title="Generate a new mission for today"
            aria-label="Generate a new mission for today"
          >
            <RefreshCw size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={styles.progress}>
        <ProgressBar value={mission.completionPercentage} />
        <span>{mission.completionPercentage}%</span>
      </div>

      <div className={ui.list}>
        {mission.tasks.map((task) => (
          <div key={task._id} className={ui.listItem}>
            <button
              className={task.completed ? ui.checked : ui.check}
              onClick={() => handleToggle(task)}
              disabled={busy}
              aria-label={task.completed ? "Mark as not done" : "Mark as done"}
            >
              {task.completed && <Check size={14} strokeWidth={3} />}
            </button>

            <div className={styles.taskText}>
              <span className={task.completed ? ui.done : undefined}>{task.title}</span>
              {task.reason && <small>{task.reason}</small>}
            </div>

            <span className={ui.muted}>{task.minutes}m</span>
          </div>
        ))}
      </div>

      <form className={styles.addRow} onSubmit={handleAdd}>
        <input
          className={ui.input}
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          placeholder="Add your own task..."
          aria-label="Add your own task"
        />
        <button className={`${ui.btnGhost} ${ui.small}`} type="submit" disabled={busy} aria-label="Add task">
          <Plus size={16} aria-hidden="true" />
        </button>
      </form>

      {error && <p className={ui.error}>{error}</p>}
    </div>
  );
};

export default MissionCard;
