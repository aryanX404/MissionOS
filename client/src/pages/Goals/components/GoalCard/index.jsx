import { Link } from "react-router-dom";
import styles from "./GoalCard.module.css";
import { formatDate } from "../../../../utils/date";
import ProgressBar from "../../../../components/ui/ProgressBar";

const GoalCard = ({ goal }) => (
  <Link className={styles.card} to={`/goals/${goal._id}`}>
    <div className={styles.top}>
      <h2>{goal.title}</h2>
      <span className={`num ${styles.percent}`}>{goal.progress}%</span>
    </div>

    <ProgressBar value={goal.progress} height={6} />

    <p className={styles.meta}>
      {goal.deadline ? `Due ${formatDate(goal.deadline)}` : "No deadline"}
      {" · "}
      <span className="num">{goal.estimatedDailyHours}h</span> a day
      {goal.status !== "active" && ` · ${goal.status}`}
    </p>
  </Link>
);

export default GoalCard;
