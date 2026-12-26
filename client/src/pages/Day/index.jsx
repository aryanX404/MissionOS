// One day from the calendar: how much was done, each goal's tasks and what
// happened to them, the habits, and anything that started that day. Today and
// later can also be marked as busy.

import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Minus, Repeat, SkipForward, Target } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import DayRing from "../../components/ui/DayRing";
import Modal from "../../components/ui/Modal";
import ui from "../../components/ui/ui.module.css";
import styles from "./Day.module.css";
import MarkForm from "../Calendar/MarkForm";
import LateGoals from "../Calendar/LateGoals";
import { MARK_ICONS } from "../../components/calendar/markIcons";
import { getDay } from "../../services/dayService";
import { addDays, fromDayKey, isRealDay, todayKey } from "../../utils/date";
import { duration, levelOf, longDay, markName, timeWords } from "../../utils/days";

const RESULT = {
  full: "Everything done",
  good: "Most of it done",
  some: "Partly done",
  low: "Only a little done",
};

const STATUS = {
  done: { icon: Check, words: "Done" },
  skipped: { icon: SkipForward, words: "Skipped" },
  moved: { icon: ArrowRight, words: "Moved to the next day" },
};
const statusOf = (task, isToday) => STATUS[task.status] || { icon: Minus, words: isToday ? "To do" : "Not done" };

const Row = ({ icon: Icon, done, title, detail }) => (
  <li className={styles.row}>
    <span className={`${styles.mark} ${done ? styles.markDone : ""}`}>
      <Icon size={14} strokeWidth={2.5} aria-hidden="true" />
    </span>
    <span className={styles.rowText}>
      <span>{title}</span>
      <span className={styles.detail}>{detail}</span>
    </span>
  </li>
);

const DayPage = ({ day }) => {
  const today = todayKey();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);
  const [changes, setChanges] = useState([]);

  const load = useCallback(
    () =>
      getDay(day)
        .then(setData)
        .catch((err) => setError(err.message)),
    [day],
  );

  useEffect(() => {
    load();
  }, [load]);

  const isToday = day === today;
  const isPast = day < today;
  const date = fromDayKey(day);
  const tasks = data?.goals.flatMap((g) => g.tasks) || [];
  const doneMinutes = tasks.filter((t) => t.status === "done").reduce((sum, t) => sum + t.minutes, 0);
  const started = data ? [...data.started.goals.map((g) => ({ ...g, goal: true })), ...data.started.habits] : [];

  const MarkIcon = MARK_ICONS[data?.mark?.kind] || MARK_ICONS.other;

  const headline = () => {
    if (data.percent != null) return data.percent === 0 ? (isToday ? "Nothing done yet" : "Nothing done") : RESULT[levelOf(data.percent)];
    if (data.rest) return "Rest day";
    if (isPast) return "No tasks this day";
    return isToday ? "No tasks yet" : "Not planned yet";
  };
  const underline = () => {
    if (data.percent != null) return doneMinutes ? `${duration(doneMinutes)} of work finished` : `${duration(tasks.reduce((s, t) => s + t.minutes, 0))} was planned`;
    if (!isPast && !isToday) return "Your tasks are planned that morning.";
    return "";
  };

  return (
    <AppShell>
      <div className={styles.top}>
        <Link className={styles.back} to={`/calendar?month=${day.slice(0, 7)}`}>
          <ArrowLeft size={16} aria-hidden="true" /> Calendar
        </Link>
        <div className={styles.titleRow}>
          <div>
            <h1>{isToday ? "Today" : date.toLocaleDateString("en-GB", { weekday: "long" })}</h1>
            <p>{date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
          </div>
          <nav className={styles.arrows} aria-label="Other days">
            <Link to={`/calendar/${addDays(day, -1)}`} replace aria-label="Day before">
              <ChevronLeft size={20} aria-hidden="true" />
            </Link>
            <Link to={`/calendar/${addDays(day, 1)}`} replace aria-label="Day after">
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </div>

      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
      <LateGoals changes={changes} onDismiss={(id) => setChanges((list) => list.filter((c) => c.goalId !== id))} />

      {!data && !error && <span className={`${ui.skeleton} ${styles.loading}`} />}

      {data && (
        <div className={styles.columns}>
          <div className={styles.column}>
            <section className={styles.summary}>
              {data.percent != null && (
                <span className={styles.ring}>
                  <DayRing percent={data.percent}>
                    <strong className="num">{data.percent}%</strong>
                  </DayRing>
                </span>
              )}
              <div>
                <h2>{headline()}</h2>
                {underline() && <p>{underline()}</p>}
                {data.light && <p>You chose a lighter day.</p>}
                {data.note && <p>&ldquo;{data.note}&rdquo;</p>}
                {isToday && (
                  <Link className={styles.link} to="/dashboard">
                    Open Today
                  </Link>
                )}
              </div>
            </section>

            {data.mark && (
              <section className={styles.event}>
                <span className={`${styles.eventIcon} ${styles[data.mark.amount]}`}>
                  <MarkIcon size={22} aria-hidden="true" />
                </span>
                <div className={styles.eventText}>
                  <h2>{markName(data.mark)}</h2>
                  <p>{timeWords(data.mark)}</p>
                  {data.mark.repeat && <p>Every {date.toLocaleDateString("en-GB", { weekday: "long" })}</p>}
                </div>
                {!isPast && (
                  <button className={ui.btnGhost} onClick={() => setMarking(true)} aria-label={`Change ${markName(data.mark)}`}>
                    Change
                  </button>
                )}
              </section>
            )}

            {started.length > 0 && (
              <section className={styles.card}>
                <h2>Started this day</h2>
                <ul>
                  {started.map((s) => (
                    <li key={s._id} className={styles.row}>
                      <span className={`${styles.mark} ${s.goal ? styles.markGoal : styles.markHabit}`}>
                        {s.goal ? <Target size={14} aria-hidden="true" /> : <Repeat size={14} aria-hidden="true" />}
                      </span>
                      <span className={styles.rowText}>
                        {s.goal ? <Link to={`/goals/${s._id}`}>{s.title}</Link> : <span>{s.title}</span>}
                        <span className={styles.detail}>{s.goal ? "Goal" : "Habit"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {data.goals.map((g) => (
              <section key={g._id} className={styles.card}>
                <h2>
                  <Link to={`/goals/${g._id}`}>{g.title}</Link>
                </h2>
                <ul>
                  {g.tasks.map((t) => {
                    const { icon, words } = statusOf(t, isToday);
                    return <Row key={t._id} icon={icon} done={t.status === "done"} title={t.title} detail={`${words}, ${duration(t.minutes)}`} />;
                  })}
                </ul>
              </section>
            ))}
          </div>

          <div className={styles.column}>
            {(isPast || isToday) && data.habits.length > 0 && (
              <section className={styles.card}>
                <h2>Habits</h2>
                <ul>
                  {data.habits.map((h) => (
                    <Row
                      key={h._id}
                      icon={h.done ? Check : Minus}
                      done={h.done}
                      title={h.name}
                      detail={h.done ? "Done" : isToday ? "Not yet" : h.targetPerWeek < 7 ? `Not this day (${h.targetPerWeek} days a week)` : "Not done"}
                    />
                  ))}
                </ul>
              </section>
            )}

            {!isPast && !data.mark && (
              <button className={`${ui.btnGhost} ${styles.busy}`} onClick={() => setMarking(true)}>
                Mark as busy
              </button>
            )}
          </div>
        </div>
      )}

      <Modal isOpen={marking} title={longDay(day)} onClose={() => setMarking(false)} width={480}>
        {marking && (
          <MarkForm
            days={[day]}
            marks={{ [day]: data?.mark }}
            from={day}
            onCancel={() => setMarking(false)}
            onDone={(result) => {
              setMarking(false);
              setChanges(result.changes || []);
              load();
            }}
          />
        )}
      </Modal>
    </AppShell>
  );
};

// A new day starts fresh; an address that isn't a date goes to the calendar.
const Day = () => {
  const { day } = useParams();
  return isRealDay(day) ? <DayPage key={day} day={day} /> : <Navigate to="/calendar" replace />;
};

export default Day;
