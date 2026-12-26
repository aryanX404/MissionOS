import styles from "./SmartGoal.module.css";
import { formatDate } from "../../../utils/date";

// Time-bound isn't in the list: it is always the goal's deadline.
const PARTS = [
  { key: "specific", letter: "S", name: "Specific" },
  { key: "measurable", letter: "M", name: "Measurable" },
  { key: "achievable", letter: "A", name: "Achievable" },
  { key: "relevant", letter: "R", name: "Relevant" },
];

const hoursLabel = (h) => (h < 1 ? `${Math.round(h * 60)} minutes` : h === 1 ? "1 hour" : `${h} hours`);

// The goal in SMART form. With onChange, the first four lines can be edited.
const SmartGoal = ({ smart, deadline, hoursPerDay, onChange }) => (
  <dl className={styles.smart}>
    {PARTS.filter(({ key }) => onChange || smart[key]).map(({ key, letter, name }) => (
      <div key={key} className={styles.row}>
        <span className={styles.letter} aria-hidden="true">
          {letter}
        </span>
        <div className={styles.text}>
          <dt>{name}</dt>
          <dd>
            {onChange ? (
              <textarea
                className={styles.input}
                value={smart[key] || ""}
                rows={2}
                maxLength={240}
                aria-label={name}
                onChange={(e) => onChange({ ...smart, [key]: e.target.value.replace(/\n/g, " ") })}
              />
            ) : (
              smart[key]
            )}
          </dd>
        </div>
      </div>
    ))}
    <div className={styles.row}>
      <span className={styles.letter} aria-hidden="true">
        T
      </span>
      <div className={styles.text}>
        <dt>Time-bound</dt>
        <dd>
          {deadline ? `By ${formatDate(deadline)}` : "No deadline yet"}
          {hoursPerDay ? `, ${hoursLabel(hoursPerDay)} a day` : ""}
        </dd>
      </div>
    </div>
  </dl>
);

export default SmartGoal;
