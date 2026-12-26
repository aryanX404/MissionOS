import styles from "./College.module.css";
import { toMinutes, toTime } from "../../utils/college";
import { clock } from "../../utils/format";

const MORNING = 7 * 60;

// A time before 7 in the morning is usually an afternoon one saved as AM:
// say so, with the fix one tap away.
const NightHint = ({ time, onFix }) => {
  if (!time || toMinutes(time) >= MORNING) return null;
  const later = toTime(toMinutes(time) + 12 * 60);
  return (
    <p className={styles.hint} role="status">
      {clock(time)} is {toMinutes(time) < 5 * 60 ? "at night" : "early morning"}.
      <button type="button" onClick={() => onFix(later)}>
        Change to {clock(later)}
      </button>
    </p>
  );
};

export default NightHint;
