import { useState } from "react";
import styles from "./Dashboard.module.css";
import ui from "../../components/ui/ui.module.css";
import { applyMidday, dismissMidday } from "../../services/aiService";
import { showToast } from "../../utils/toast";

// The midday check-in: a short note and, maybe, suggested changes.
// Nothing changes until "Apply".
const MiddayCard = ({ midday, missions, onDone, onApplied }) => {
  const [busy, setBusy] = useState(false);

  const titleOf = (goalId, taskId) =>
    missions.find((m) => String(m.goal._id) === goalId)?.tasks.find((t) => String(t._id) === taskId)?.title;
  const goalOf = (goalId) => missions.find((m) => String(m.goal._id) === goalId)?.goal.title;

  const lines = midday.changes.flatMap((c) => [
    ...c.moveToTomorrow.map((id) => ({ key: id, text: `Move to tomorrow: ${titleOf(c.goalId, id) || "a task"}` })),
    ...c.add.map((t) => ({ key: t.title, text: `Add to ${goalOf(c.goalId) || "a goal"}: ${t.title} (${t.minutes}m)` })),
  ]);

  const run = async (action, after) => {
    try {
      setBusy(true);
      const { midday: next } = await action();
      onDone(next);
      after?.();
    } catch (err) {
      showToast(`Couldn't save that. ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.midday} aria-labelledby="midday-title">
      <h2 id="midday-title" className={styles.middayTitle}>
        Midday check-in
      </h2>
      <p>{midday.message}</p>
      {lines.length > 0 && (
        <ul className={styles.middayList}>
          {lines.map((l) => (
            <li key={l.key}>{l.text}</li>
          ))}
        </ul>
      )}
      <div className={styles.middayActions}>
        {lines.length > 0 && (
          <button className={ui.btn} disabled={busy} onClick={() => run(applyMidday, onApplied)}>
            Apply
          </button>
        )}
        <button className={ui.btnGhost} disabled={busy} onClick={() => run(dismissMidday)}>
          {lines.length > 0 ? "Keep my plan" : "OK"}
        </button>
      </div>
    </section>
  );
};

export default MiddayCard;
