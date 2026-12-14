import { useNavigate } from "react-router-dom";
import styles from "./MissionModule.module.css";
import ProgressBar from "../../ui/ProgressBar";

// Today's overall status: progress across all missions, streak, focus, XP,
// and a button that jumps to the next unfinished task's goal.
const MissionModule = ({ data }) => {
  const navigate = useNavigate();
  const { today, streak, xpToday, missions } = data;

  // First mission that still has an open task.
  const nextMission = missions.find((m) => m.tasks.some((t) => !t.completed));
  const nextTask = nextMission?.tasks.find((t) => !t.completed);

  const headline =
    today.total === 0
      ? "No mission yet"
      : today.done === today.total
        ? "Mission complete"
        : `${today.total - today.done} task${today.total - today.done > 1 ? "s" : ""} left today`;

  return (
    <div className={styles.container}>
      <div className={styles.section}>
        <span className={styles.label}>TODAY'S MISSION</span>
        <h2>{headline}</h2>
      </div>

      <div className={styles.section}>
        <div className={styles.progressHeader}>
          <span>Mission Progress</span>
          <span>{today.percentage}%</span>
        </div>
        <ProgressBar value={today.percentage} height={10} />
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <h3>{streak}</h3>
          <p>Day Streak</p>
        </div>

        <div className={styles.stat}>
          <h3>{today.done}/{today.total}</h3>
          <p>Tasks Done</p>
        </div>

        <div className={styles.stat}>
          <h3>+{xpToday}</h3>
          <p>XP Today</p>
        </div>
      </div>

      {nextTask ? (
        <button className={styles.button} onClick={() => navigate(`/goals/${nextMission.goal._id}`)}>
          ▶ {nextTask.title}
        </button>
      ) : today.total === 0 ? (
        <button className={styles.button} onClick={() => navigate("/goals")}>
          ▶ Create a goal and generate its roadmap
        </button>
      ) : (
        <button className={styles.button} onClick={() => navigate("/journal")}>
          ▶ Reflect on today in your journal
        </button>
      )}
    </div>
  );
};

export default MissionModule;
