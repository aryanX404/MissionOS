import { Link } from "react-router-dom";
import styles from "./GoalCard.module.css";
import ui from "../../../../components/ui/ui.module.css";
import PriorityTag from "../PriorityTag";
import { formatDate } from "../../../../utils/date";
import ProgressBar from "../../../../components/ui/ProgressBar";

const GoalCard = ({ goal }) => (
  <Link to={`/goals/${goal._id}`} className={styles.card}>
    <div className={styles.top}>
      <h2>{goal.title}</h2>
      <PriorityTag priority={goal.priority} />
    </div>

    {goal.description && <p className={styles.description}>{goal.description}</p>}

    <div className={styles.bottom}>
      <div className={styles.meta}>
        <span>{goal.deadline ? `Due ${formatDate(goal.deadline)}` : "No deadline"}</span>
        <span>{goal.roadmapGenerated ? `Phase ${goal.currentPhase}` : "No roadmap yet"}</span>
        {goal.status !== "active" && <span className={ui.pillMuted}>{goal.status}</span>}
        <strong>{goal.progress}%</strong>
      </div>

      <ProgressBar value={goal.progress} />
    </div>
  </Link>
);

export default GoalCard;
