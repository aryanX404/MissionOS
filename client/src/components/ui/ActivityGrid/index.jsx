import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import styles from "./ActivityGrid.module.css";
import { getDays } from "../../../services/dayService";
import { addDays, formatDay, mondayOf, todayKey } from "../../../utils/date";
import { levelOf, longDay } from "../../../utils/days";

const WEEKS = 53;
const HEAT = { low: 1, some: 2, good: 3, full: 4 };
const heatOf = (percent) => (percent ? HEAT[levelOf(percent)] : 0);

const words = (day, info) => {
  if (info?.percent != null) return `${longDay(day)}: ${info.percent}% done`;
  return `${longDay(day)}: ${info?.rest ? "rest day" : "no tasks"}`;
};

// A year of days as small boxes, one column per week: the greener, the more
// was done. `week` (a Monday) outlines that week. A box opens its day.
const ActivityGrid = ({ week }) => {
  const today = todayKey();
  const first = addDays(mondayOf(today), -7 * (WEEKS - 1));
  const [days, setDays] = useState(null);
  const [error, setError] = useState("");
  const scroller = useRef(null);

  useEffect(() => {
    let live = true;
    getDays(first, today)
      .then((data) => live && setDays(data))
      .catch((err) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [first, today]);

  // Start at the newest weeks; older ones are a swipe away.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [days]);

  const percents = Object.values(days || {}).map((d) => d.percent);
  const active = percents.filter((p) => p > 0).length;
  const full = percents.filter((p) => p >= 100).length;

  const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(first, i * 7));
  // A month's name goes above the first week that starts in it.
  const monthAt = (monday, i) => {
    const name = formatDay(monday, { month: "short" });
    return i > 0 && name !== formatDay(weeks[i - 1], { month: "short" }) ? name : "";
  };

  return (
    <section className={styles.card} aria-label="Your activity">
      <div className={styles.head}>
        <h2>Your activity</h2>
        {days && (
          <p>
            <b className="num">{active}</b> active {active === 1 ? "day" : "days"}, <b className="num">{full}</b> full
          </p>
        )}
      </div>
      {error && <p className={styles.note}>{error}</p>}

      <div className={styles.body}>
        <div className={styles.weekdays} aria-hidden="true">
          <span>Mon</span>
          <span>Wed</span>
          <span>Fri</span>
        </div>
        <div className={styles.scroller} ref={scroller}>
          <div className={styles.grid}>
            {weeks.map((monday, i) => (
              <div key={monday} className={`${styles.week} ${monday === week ? styles.current : ""}`}>
                <span className={styles.month}>{monthAt(monday, i)}</span>
                {Array.from({ length: 7 }, (_, d) => addDays(monday, d)).map((day) =>
                  day > today ? (
                    <span key={day} className={styles.later} />
                  ) : (
                    // The calendar is the way in with a keyboard: 371 tab stops help nobody.
                    <Link
                      key={day}
                      to={`/calendar/${day}`}
                      tabIndex={-1}
                      className={`${styles.box} ${styles[`heat${heatOf(days?.[day]?.percent)}`]}`}
                      title={words(day, days?.[day])}
                      aria-label={words(day, days?.[day])}
                    />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.legend} aria-hidden="true">
        Less
        {[0, 1, 2, 3, 4].map((n) => (
          <span key={n} className={`${styles.box} ${styles[`heat${n}`]}`} />
        ))}
        More
      </div>
    </section>
  );
};

export default ActivityGrid;
