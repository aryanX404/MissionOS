import styles from "./Ring.module.css";

const R = 23;
const LENGTH = 2 * Math.PI * R;

// A small progress ring with the percentage inside. value: 0-100.
const Ring = ({ value = 0, label }) => {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <span className={styles.ring} role="img" aria-label={`${label ? `${label}: ` : ""}${clamped}%`}>
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle className={styles.track} cx="26" cy="26" r={R} />
        {clamped > 0 && (
          <circle
            className={styles.value}
            cx="26"
            cy="26"
            r={R}
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - clamped / 100)}
          />
        )}
      </svg>
      <span className="num" aria-hidden="true">
        {clamped}%
      </span>
    </span>
  );
};

export default Ring;
