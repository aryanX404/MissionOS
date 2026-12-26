import styles from "./PriorityTag.module.css";

// One to three bars plus the word, so priority doesn't rely on colour alone.
const LEVELS = { Low: 1, Medium: 2, High: 3 };

const PriorityTag = ({ priority }) => (
  <span className={`${styles.tag} ${styles[priority.toLowerCase()]}`}>
    <span className={styles.bars} aria-hidden="true">
      {[1, 2, 3].map((level) => (
        <i key={level} className={level <= LEVELS[priority] ? styles.on : undefined} />
      ))}
    </span>
    {priority} priority
  </span>
);

export default PriorityTag;
