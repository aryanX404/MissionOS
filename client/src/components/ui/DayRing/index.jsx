import styles from "./DayRing.module.css";
import { levelOf } from "../../../utils/days";

const R = 21;
const LENGTH = 2 * Math.PI * R;

// The ring around a day: its length and colour show how much was done.
// percent: 0-100, or null for no ring. Fills the box it is put in.
const DayRing = ({ percent, children }) => {
  const has = percent != null;
  const value = Math.min(100, Math.max(0, percent || 0));
  return (
    <span className={`${styles.ring} ${has ? styles[levelOf(value)] : ""}`}>
      {has && (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle className={styles.track} cx="24" cy="24" r={R} />
          {value > 0 && (
            <circle className={styles.value} cx="24" cy="24" r={R} strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - value / 100)} />
          )}
        </svg>
      )}
      {children}
    </span>
  );
};

export default DayRing;
