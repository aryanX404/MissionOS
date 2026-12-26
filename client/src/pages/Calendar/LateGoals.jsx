// Goals that would now finish later because of marked days. The user chooses
// what to do; nothing changes on its own.

import { useNavigate } from "react-router-dom";
import ui from "../../components/ui/ui.module.css";
import styles from "./LateGoals.module.css";
import { updateGoal } from "../../services/goalService";
import { formatDay, todayKey } from "../../utils/date";
import { showToast } from "../../utils/toast";
import { forget } from "../../utils/cache";

const LateGoals = ({ changes, onDismiss }) => {
  const navigate = useNavigate();

  const moveDeadline = async (change) => {
    try {
      await updateGoal(change.goalId, { deadline: change.finishDay, day: todayKey() });
      forget("goals");
      onDismiss(change.goalId);
      showToast(`Deadline moved to ${formatDay(change.finishDay)}.`);
    } catch (err) {
      showToast(err.message);
    }
  };

  return changes.map((c) => (
    <section key={c.goalId} className={styles.change} role="status">
      <p>
        With these days, <strong>{c.title}</strong> would finish around <strong>{formatDay(c.finishDay)}</strong>
        {c.deadline && <>, after your {formatDay(c.deadline)} deadline</>}.
      </p>
      <div className={styles.actions}>
        {c.finishDay && (
          <button className={ui.btn} onClick={() => moveDeadline(c)}>
            Move deadline to {formatDay(c.finishDay)}
          </button>
        )}
        <button className={ui.btnGhost} onClick={() => navigate(`/goals/${c.goalId}?chat=1`)}>
          Talk it through
        </button>
        <button className={ui.btnGhost} onClick={() => onDismiss(c.goalId)}>
          Keep as is
        </button>
      </div>
    </section>
  ));
};

export default LateGoals;
