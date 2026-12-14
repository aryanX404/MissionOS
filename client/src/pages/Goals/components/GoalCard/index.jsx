import styles from "./GoalCard.module.css";
import { useNavigate } from "react-router-dom";
import { formatDate } from "../../../../utils/date";
import ProgressBar from "../../../../components/ui/ProgressBar";

const GoalCard = ({ goal }) => {
  const navigate = useNavigate();

  return (
    <div className={styles.card} onClick={() => navigate(`/goals/${goal._id}`)}>
      <div className={styles.top}>
        <h2>{goal.title}</h2>

        <span className={`${styles.priority} ${styles[goal.priority.toLowerCase()]}`}>
          {goal.priority}
        </span>
      </div>

      {goal.description && <p className={styles.description}>{goal.description}</p>}

      <div className={styles.footer}>
        <div>
          <span className={styles.label}>Deadline</span>
          <p>{formatDate(goal.deadline)}</p>
        </div>

        <div className={styles.tags}>
          {goal.status !== "active" && <span className={styles.tag}>{goal.status}</span>}
          <span className={goal.roadmapGenerated ? styles.tagOn : styles.tag}>
            {goal.roadmapGenerated ? `Phase ${goal.currentPhase}` : "No roadmap"}
          </span>
        </div>
      </div>

      <div className={styles.progressSection}>
        <div className={styles.progressTop}>
          <span>Progress</span>
          <span>{goal.progress}%</span>
        </div>

        <ProgressBar value={goal.progress} />
      </div>
    </div>
  );
};

export default GoalCard;
