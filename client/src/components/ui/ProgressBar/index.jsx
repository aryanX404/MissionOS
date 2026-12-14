import styles from "./ProgressBar.module.css";

// value: 0-100. `tone` switches colour for warnings (e.g. budget almost used).
const ProgressBar = ({ value = 0, tone = "accent", height = 8 }) => (
  <div
    className={styles.track}
    style={{ height }}
    role="progressbar"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(Math.min(100, Math.max(0, value)))}
  >
    <div
      className={`${styles.fill} ${styles[tone]}`}
      style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
    />
  </div>
);

export default ProgressBar;
