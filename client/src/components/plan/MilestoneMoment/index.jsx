// "Milestone complete": shown once when a week's end finishes a milestone.
import { useState } from "react";
import { Trophy } from "lucide-react";
import styles from "./MilestoneMoment.module.css";
import ui from "../../ui/ui.module.css";
import Confetti from "../../ui/Confetti";
import { celebrateSeen } from "../../../services/goalService";

const MilestoneMoment = ({ goalId, goalTitle, celebrate, onDone }) => {
  const [closing, setClosing] = useState(false);
  const close = () => {
    setClosing(true);
    onDone?.();
    celebrateSeen(goalId).catch(() => {});
  };
  if (closing) return null;
  return (
    <section className={styles.moment} role="status" aria-label="Milestone complete">
      <Confetti />
      <Trophy size={28} className={styles.icon} aria-hidden="true" />
      <div className={styles.text}>
        <p className={styles.kicker}>Milestone complete · {goalTitle}</p>
        <h2 className={styles.title}>{celebrate.milestone}</h2>
        <p className={styles.next}>
          {celebrate.next ? <>Next up: <strong>{celebrate.next}</strong></> : "That was the last milestone. Goal reached."}
        </p>
      </div>
      <button className={ui.btn} onClick={close}>
        Nice
      </button>
    </section>
  );
};

export default MilestoneMoment;
