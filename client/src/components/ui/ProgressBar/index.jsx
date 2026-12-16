import styles from "./ProgressBar.module.css";

// value: 0-100. `tone` switches colour for warnings (e.g. budget almost used).
// The fill grows with a transform, so the change animates smoothly.
const ProgressBar = ({ value = 0, tone = "accent", height = 8, label }) => {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      className={styles.track}
      style={{ height }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
    >
      <div className={`${styles.fill} ${styles[tone]}`} style={{ transform: `scaleX(${clamped / 100})` }} />
    </div>
  );
};

export default ProgressBar;
