import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import { tint } from "./tint";
import { TARGETS, attendanceOf } from "../../utils/college";

// What the number means for the student, not just the number.
const advice = ({ state, canMiss, mustAttend }, target) => {
  if (state === "none") return "No classes marked yet";
  if (state === "low") return `Attend the next ${mustAttend === 1 ? "one" : mustAttend} to get back to ${target}%`;
  if (state === "edge") return "Right on the line. Make the next one.";
  return `You can miss ${canMiss} more and still have ${target}%`;
};

const Attendance = ({ college, statsOf, onTarget }) => {
  const { subjects, marks, target } = college;
  const overall = attendanceOf(marks, target);
  return (
    <section className={styles.attendance} aria-label="Attendance by subject">
      <div className={ui.spread}>
        <h2 className={styles.dayTitle}>
          Attendance {overall.held > 0 && <span className={`num ${styles.overall}`}>{overall.percent}% overall</span>}
        </h2>
        <label className={styles.inline}>
          <span className={ui.muted}>Goal</span>
          <select className={ui.input} value={target} onChange={(e) => onTarget(Number(e.target.value))}>
            {[...new Set([...TARGETS, target])].sort((a, b) => a - b).map((t) => (
              <option key={t} value={t}>
                {t}%
              </option>
            ))}
          </select>
        </label>
      </div>

      {overall.held === 0 ? (
        <p className={styles.noClasses}>Mark a class present or absent and each subject&apos;s percentage shows up here.</p>
      ) : (
        <ul className={styles.subjects}>
          {subjects.map((s) => {
            const stats = statsOf.get(s._id);
            return (
              <li key={s._id} className={`${styles.score} ${styles.tint}`} style={tint(s)}>
                <span className={styles.subjectName}>{s.name}</span>
                <span className={styles.percent}>
                  <span className="num">
                    {stats.present}/{stats.held}
                  </span>
                  <strong className={`num ${styles[`is_${stats.state}`]}`}>{stats.percent === null ? "–" : `${stats.percent}%`}</strong>
                </span>
                {/* Filled to the percentage, with a tick at the goal */}
                <span className={styles.meter} aria-hidden="true">
                  <i style={{ width: `${stats.percent || 0}%` }} />
                  <b style={{ left: `${target}%` }} />
                </span>
                <span className={`${styles.advice} ${styles[`is_${stats.state}`]}`}>{advice(stats, target)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default Attendance;
