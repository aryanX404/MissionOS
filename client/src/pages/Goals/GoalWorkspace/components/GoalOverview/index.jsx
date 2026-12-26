import styles from "./GoalOverview.module.css";
import PriorityTag from "../../../components/PriorityTag";
import ProgressBar from "../../../../../components/ui/ProgressBar";
import SegmentBar from "../../../../../components/ui/SegmentBar";
import { formatDate } from "../../../../../utils/date";

// Title, key facts and progress. With milestones, progress is one segment
// per milestone; without them it is a plain bar.
const GoalOverview = ({ goal, children }) => {
  const progress = goal.progress || 0;
  const facts = [
    ["Progress", `${progress}%`],
    ["Deadline", formatDate(goal.deadline)],
    ["Daily time", `${goal.estimatedDailyHours} h`],
    ["Status", goal.status[0].toUpperCase() + goal.status.slice(1)],
    ["Created", formatDate(goal.createdAt)],
  ];

  return (
    <section className={styles.overview}>
      <div className={styles.header}>
        <div>
          <h1>{goal.title}</h1>
          {goal.description && <p>{goal.description}</p>}
          <PriorityTag priority={goal.priority} />
        </div>

        <div className={styles.actions}>{children}</div>
      </div>

      {goal.milestones.length > 0 ? (
        <SegmentBar items={goal.milestones.map((m) => m.completed)} height={14} label="Milestones" />
      ) : (
        <ProgressBar value={progress} height={14} />
      )}

      <dl className={styles.facts}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default GoalOverview;
