import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import styles from "./GoalCard.module.css";
import { formatDate } from "../../../../utils/date";
import Ring from "../../../../components/ui/Ring";
import { inSetup } from "../../../../utils/goals";

// A goal still in setup (no plan running yet) opens its setup.
const GoalCard = ({ goal }) => {
  const setup = inSetup(goal);

  return (
    <Link className={styles.card} to={setup ? `/goals/${goal._id}/setup` : `/goals/${goal._id}`}>
      {!setup && <Ring value={goal.progress} label="Progress" />}

      <div className={styles.text}>
        <h2>{goal.title}</h2>
        {setup ? (
          <p className={styles.setup}>Finish setup to get daily tasks</p>
        ) : (
          <p className={styles.meta}>
            {goal.deadline ? `Due ${formatDate(goal.deadline)}` : "No deadline"}
            {", "}
            <span className="num">{goal.estimatedDailyHours}h</span> a day
            {goal.status !== "active" && `, ${goal.status}`}
            {goal.planStatus === "review" && ", make it SMART"}
          </p>
        )}
      </div>

      <ChevronRight className={styles.chevron} size={20} aria-hidden="true" />
    </Link>
  );
};

export default GoalCard;
