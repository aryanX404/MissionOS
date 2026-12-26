// The calendar on Today: three days back, today and three ahead, each with its
// ring or its event, and the next busy day in words. Everything opens the
// calendar or one of its days.

import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, ChevronRight } from "lucide-react";
import DayRing from "../../ui/DayRing";
import styles from "./CalendarStrip.module.css";
import { MARK_ICONS } from "../markIcons";
import useCached from "../../../hooks/useCached";
import { getDays } from "../../../services/dayService";
import { getCalendar } from "../../../services/availabilityService";
import { addDays, shortWeekday, todayKey } from "../../../utils/date";
import { longDay, markName, timeWords } from "../../../utils/days";

const AHEAD_DAYS = 14;

const describe = (day, info, mark) =>
  [longDay(day), info?.percent != null && `${info.percent}% done`, info?.rest && info.percent == null && "rest day", mark && markName(mark)]
    .filter(Boolean)
    .join(", ");

// done: today's finished tasks; when it changes, today's ring is read again.
const CalendarStrip = ({ done }) => {
  const today = todayKey();
  const from = addDays(today, -3);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const [data, , { refresh }] = useCached(`strip:${today}`, () =>
    Promise.all([getDays(from, today), getCalendar(today, 3)]).then(([info, view]) => ({ info, marks: view.days })),
  );

  const seen = useRef(done);
  useEffect(() => {
    if (seen.current === done) return undefined;
    // Shortly after the tick, so the server has it.
    const timer = setTimeout(() => {
      seen.current = done;
      refresh().catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
  }, [done, refresh]);

  const marks = data?.marks || {};
  const nextDay = Array.from({ length: AHEAD_DAYS }, (_, i) => addDays(today, i + 1)).find((d) => marks[d]);
  const next = nextDay && marks[nextDay];
  const NextIcon = next ? MARK_ICONS[next.kind] || MARK_ICONS.other : CalendarPlus;

  return (
    <section className={styles.card} aria-label="Calendar">
      <Link className={styles.head} to="/calendar">
        <h2>Calendar</h2>
        <span>
          See the month <ChevronRight size={16} aria-hidden="true" />
        </span>
      </Link>

      <ol className={styles.days}>
        {days.map((day) => {
          const info = data?.info[day];
          const mark = marks[day];
          const Icon = mark && (MARK_ICONS[mark.kind] || MARK_ICONS.other);
          return (
            <li key={day}>
              <Link
                to={`/calendar/${day}`}
                className={day === today ? styles.today : day > today ? styles.later : ""}
                aria-label={describe(day, info, mark)}
                aria-current={day === today ? "date" : undefined}
              >
                <span className={styles.weekday}>{shortWeekday(day)}</span>
                <DayRing percent={info?.percent}>
                  <span className={`num ${styles.date} ${mark ? styles[mark.amount] : ""}`}>{Number(day.slice(8))}</span>
                </DayRing>
                {Icon && (
                  <span className={`${styles.badge} ${styles[mark.amount]}`}>
                    <Icon size={11} strokeWidth={2.25} aria-hidden="true" />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>

      {data && (
        <Link className={styles.next} to={next ? `/calendar/${nextDay}` : "/calendar?mark=1"}>
          <span className={`${styles.nextIcon} ${next ? styles[next.amount] : ""}`}>
            <NextIcon size={18} aria-hidden="true" />
          </span>
          <span className={styles.nextText}>
            <strong>{next ? `${markName(next)}, ${longDay(nextDay)}` : "Busy day coming up?"}</strong>
            <span>{next ? timeWords(next) : "Mark it and your plan makes room."}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
};

export default CalendarStrip;
