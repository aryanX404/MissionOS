import { useState } from "react";
import styles from "./Dashboard.module.css";
import ui from "../../components/ui/ui.module.css";

const TIMES = [
  { label: "30m", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "2h", minutes: 120 },
  { label: "3h+", minutes: 180 },
];
const ENERGY = ["low", "ok", "high"];

// "How much time today?" before the day's plan is made. Pick a time and an
// energy level (one tap each); Skip plans with each goal's own hours/day.
const CheckIn = ({ onSubmit, busy }) => {
  const [minutes, setMinutes] = useState(null);
  const [energy, setEnergy] = useState(null);

  const pick = (m, e) => {
    setMinutes(m);
    setEnergy(e);
    if (m != null && e != null) onSubmit(m, e);
  };

  if (busy) {
    return (
      <section className={styles.checkIn} aria-busy="true">
        <p className={styles.checkTitle}>Making today&apos;s plan…</p>
        <span className={ui.skeleton} style={{ width: "70%", height: 14 }} />
      </section>
    );
  }

  return (
    <section className={styles.checkIn} aria-labelledby="checkin-title">
      <h2 id="checkin-title" className={styles.checkTitle}>
        Before today&apos;s plan
      </h2>

      <div className={styles.checkRow} role="group" aria-label="Time today">
        <span className={styles.checkLabel}>Time today</span>
        <div className={styles.pills}>
          {TIMES.map((t) => (
            <button
              key={t.minutes}
              className={minutes === t.minutes ? `${styles.pill} ${styles.pillOn}` : styles.pill}
              aria-pressed={minutes === t.minutes}
              onClick={() => pick(t.minutes, energy)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.checkRow} role="group" aria-label="Energy">
        <span className={styles.checkLabel}>Energy</span>
        <div className={styles.pills}>
          {ENERGY.map((e) => (
            <button
              key={e}
              className={energy === e ? `${styles.pill} ${styles.pillOn}` : styles.pill}
              aria-pressed={energy === e}
              onClick={() => pick(minutes, e)}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.checkActions}>
        {minutes != null && energy == null && (
          <button className={ui.btn} onClick={() => onSubmit(minutes, "ok")}>
            Plan my day
          </button>
        )}
        <button className={styles.textBtn} onClick={() => onSubmit(null, null)}>
          Skip, use my usual hours
        </button>
      </div>
    </section>
  );
};

export default CheckIn;
