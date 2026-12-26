import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import { tint } from "./tint";
import { GRADES, plural, spiOf } from "../../utils/college";

// Pick the grade you expect in each subject; the SPI at the top follows.
const Spi = ({ college, onGrade }) => {
  const { subjects } = college;
  const { spi, credits, graded } = spiOf(subjects);
  return (
    <>
      <section className={styles.spi} aria-label="Expected SPI" aria-live="polite">
        <div>
          <p className={styles.spiLabel}>Expected SPI</p>
          <p className={ui.muted}>
            {graded ? `${graded} of ${plural(subjects.length, "subject")} · ${plural(credits, "credit")}` : "Pick a grade below to see it."}
          </p>
        </div>
        <p className={styles.spiValue}>
          <strong className="num">{spi === null ? "–" : spi.toFixed(2)}</strong> / 10
        </p>
        <span className={styles.spiBar} aria-hidden="true">
          <i style={{ width: `${(spi || 0) * 10}%` }} />
        </span>
      </section>

      <ul className={styles.subjects}>
        {subjects.map((s) => {
          const points = GRADES.find((g) => g.value === s.grade)?.points;
          return (
            <li key={s._id} className={`${styles.gradeRow} ${styles.tint}`} style={tint(s)}>
              <span className={styles.subjectText}>
                <span className={styles.subjectName}>{s.name}</span>
                <span className={ui.muted}>
                  {plural(s.credits, "credit")}
                  {points ? ` · ${points} points` : ""}
                </span>
              </span>
              <select
                className={`${styles.grade} ${s.grade ? styles.gradeOn : ""}`}
                aria-label={`Expected grade in ${s.name}`}
                value={s.grade || ""}
                onChange={(e) => onGrade(s, e.target.value)}
              >
                <option value="">Grade</option>
                {GRADES.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.value}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
    </>
  );
};

export default Spi;
