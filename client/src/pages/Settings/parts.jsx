// The building blocks of the Settings page: a titled group of rows, a row
// that opens something, and a row with a switch.

import { useId } from "react";
import { ChevronRight } from "lucide-react";
import styles from "./Settings.module.css";

export const Group = ({ title, children }) => (
  <section className={styles.group}>
    <h2>{title}</h2>
    <div className={styles.rows}>{children}</div>
  </section>
);

// With onClick it is a button; without, it only shows a value. The arrow means
// it opens something; `plain` leaves it out for rows that act right away.
export const Row = ({ icon: Icon, label, value, onClick, plain = false, danger = false }) => {
  const content = (
    <>
      <Icon size={20} className={styles.icon} aria-hidden="true" />
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {value && <span className={styles.value}>{value}</span>}
      </span>
      {onClick && !danger && !plain && <ChevronRight size={18} className={styles.chevron} aria-hidden="true" />}
    </>
  );
  return onClick ? (
    <button type="button" className={`${styles.row} ${danger ? styles.danger : ""}`} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={styles.row}>{content}</div>
  );
};

export const SwitchRow = ({ icon: Icon, label, hint, on, onChange, disabled }) => {
  const id = useId();
  return (
    <div className={styles.row}>
      <Icon size={20} className={styles.icon} aria-hidden="true" />
      <span className={styles.text}>
        <span id={id} className={styles.label}>
          {label}
        </span>
        {hint && <span className={styles.value}>{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        className={`${styles.switch} ${on ? styles.switchOn : ""}`}
        onClick={() => onChange(!on)}
        disabled={disabled}
      >
        <span className={styles.knob} />
      </button>
    </div>
  );
};
