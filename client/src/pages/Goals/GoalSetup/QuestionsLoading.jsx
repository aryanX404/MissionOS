import ui from "../../../components/ui/ui.module.css";
import styles from "./GoalSetup.module.css";

// A step waiting for the AI, or what went wrong.
const QuestionsLoading = ({ heading, thinking, error, onRetry, onBack }) => (
  <div className={styles.step}>
    <h1 className={styles.heading}>{heading}</h1>
    {error ? (
      <>
        <p className={ui.error}>{error}</p>
        <div className={styles.actions}>
          <button className={ui.btnGhost} onClick={onBack}>
            Back
          </button>
          <button className={ui.btn} onClick={onRetry}>
            Try again
          </button>
        </div>
      </>
    ) : (
      <p className={styles.thinking}>{thinking}</p>
    )}
  </div>
);

export default QuestionsLoading;
