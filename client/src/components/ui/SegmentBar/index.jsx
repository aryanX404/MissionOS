import styles from "./SegmentBar.module.css";

// Progress shown as one segment per item, so you can count what's left.
// items: array of booleans (true = done).
const SegmentBar = ({ items, height = 8, label }) => {
  const done = items.filter(Boolean).length;

  return (
    <div
      className={styles.bar}
      style={{ height }}
      role="img"
      aria-label={`${label ? `${label}: ` : ""}${done} of ${items.length} done`}
    >
      {items.map((isDone, i) => (
        <span key={i} className={isDone ? styles.done : styles.open} />
      ))}
    </div>
  );
};

export default SegmentBar;
