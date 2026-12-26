import { useState } from "react";
import { Link } from "react-router-dom";
import { Flame } from "lucide-react";
import styles from "./TodayPanel.module.css";
import ui from "../../ui/ui.module.css";
import CyberButton from "../../ui/CyberButton";
import SegmentBar from "../../ui/SegmentBar";
import { getStoredUser } from "../../../utils/storage";

const greetingFor = (hour) => {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
};

const headlineFor = ({ total, done }) => {
  const left = total - done;
  if (total === 0) return "No missions for today yet";
  if (left === 0) return "All missions complete";
  return `${left} task${left > 1 ? "s" : ""} left today`;
};

// The top of the dashboard: how much is left, and the one thing to do next.
// Each goal gets a group of segments, one segment per task.
const TodayPanel = ({ data, onCompleteTask }) => {
  const [saving, setSaving] = useState(false);
  const { today, streak, xpToday, missions } = data;
  const firstName = getStoredUser()?.name?.split(" ")[0];

  // First mission that still has an open task.
  const nextMission = missions.find((m) => m.tasks.some((t) => !t.completed));
  const nextTask = nextMission?.tasks.find((t) => !t.completed);

  const handleDone = async () => {
    setSaving(true);
    await onCompleteTask(nextMission, nextTask);
    setSaving(false);
  };

  return (
    <section className={styles.panel}>
      <div className={styles.top}>
        <div>
          <p className={styles.greeting}>
            {greetingFor(new Date().getHours())}
            {firstName && `, ${firstName}`}
          </p>
          <h1>{headlineFor(today)}</h1>
        </div>

        <dl className={styles.stats}>
          <div>
            <dt>Day streak</dt>
            <dd className={ui.streak}>
              <Flame size={18} /> {streak}
            </dd>
          </div>
          <div>
            <dt>XP today</dt>
            <dd>{xpToday}</dd>
          </div>
        </dl>
      </div>

      {missions.length > 0 && (
        <div className={styles.groups}>
          {missions.map((m) => (
            <Link
              key={m._id}
              to={`/goals/${m.goal._id}`}
              className={styles.group}
              style={{ "--tasks": m.tasks.length }}
            >
              <SegmentBar items={m.tasks.map((t) => t.completed)} height={14} label={m.goal.title} />
              <span>{m.goal.title}</span>
            </Link>
          ))}
        </div>
      )}

      {nextTask && (
        <div className={styles.next}>
          <div>
            <p className={styles.nextLabel}>Next up, {nextTask.minutes} min</p>
            <p className={styles.nextTitle}>{nextTask.title}</p>
          </div>
          <CyberButton onClick={handleDone} disabled={saving}>
            Mark as done
          </CyberButton>
        </div>
      )}
    </section>
  );
};

export default TodayPanel;
