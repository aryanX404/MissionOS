import { Check, Clock } from "lucide-react";
import styles from "./TodayPanel.module.css";
import Confetti from "../../components/ui/Confetti";

const R = 42;
const LENGTH = 2 * Math.PI * R;

// 150 -> "2h 30m"
const duration = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ");
};

// One line for each part of the day. Funny and encouraging, never insulting.
const LINES = {
  start: ["Fresh day. The first tick is the best one.", "Nothing done yet, nothing to fear.", "Your list is warmed up. Your turn."],
  going: ["Good start. Keep it rolling.", "You're moving. The list is getting nervous.", "Nice pace. One task at a time."],
  half: ["Past halfway. It's downhill from here.", "More done than left. Lovely sight.", "The hard half is behind you."],
  last: ["One left. It's already packing its bags.", "Just one more, then the day is yours.", "Last one. Finish it like a movie ending."],
  complete: ["All done. Go do nothing, with pride.", "Every task ticked. Future you says thanks.", "That's the whole list. Take a bow."],
};

const stateOf = (done, total) => {
  if (done === total) return "complete";
  if (done === 0) return "start";
  if (total - done === 1) return "last";
  return done / total >= 0.5 ? "half" : "going";
};

// The same line all day for each state, a different one tomorrow.
const lineFor = (state, day = "") => LINES[state][Number(day.slice(-2) || 0) % LINES[state].length];

const Fact = ({ value, label }) => (
  <div className={styles.fact}>
    <dt>{label}</dt>
    <dd className="num">{value}</dd>
  </div>
);

// The day at a glance: a ring with the tasks done, a line about how it's
// going, then the next task, or the day's numbers once everything is done.
// The ring counts tasks; the calendar's percentage weighs them, so no % here.
// next: { task, mission } or null when nothing is open. habits: { done, total }.
const TodayPanel = ({ day, done, total, minutesLeft, minutesDone, streak, habits, next, onDone, celebrate }) => {
  const state = stateOf(done, total);
  const complete = state === "complete";
  const left = total - done;

  return (
    <section className={styles.panel} aria-label="Today's progress">
      {celebrate && <Confetti />}

      <div className={styles.top}>
        <div
          className={styles.ring}
          role="progressbar"
          aria-label="Today's tasks done"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-valuetext={`${done} of ${total} done`}
        >
          <svg viewBox="0 0 96 96" aria-hidden="true">
            <circle className={styles.track} cx="48" cy="48" r={R} />
            {done > 0 && (
              <circle
                className={styles.value}
                cx="48"
                cy="48"
                r={R}
                strokeDasharray={LENGTH}
                strokeDashoffset={LENGTH * (1 - done / total)}
              />
            )}
          </svg>
          {complete ? (
            <Check size={40} strokeWidth={3} aria-hidden="true" />
          ) : (
            <span className={`num ${styles.count}`} aria-hidden="true">
              {done}
              <small>/{total}</small>
            </span>
          )}
        </div>

        <div className={styles.text}>
          <h2 className={styles.title}>{complete ? "Day complete" : `${left} ${left === 1 ? "task" : "tasks"} to go`}</h2>
          <p className={styles.line}>{lineFor(state, day)}</p>
          {!complete && minutesLeft > 0 && (
            <p className={styles.time}>
              <Clock size={15} aria-hidden="true" />
              <span className="num">About {duration(minutesLeft)} left</span>
            </p>
          )}
        </div>
      </div>

      {complete ? (
        <dl className={styles.facts}>
          <Fact value={done} label="Tasks" />
          {minutesDone > 0 && <Fact value={duration(minutesDone)} label="Work" />}
          {habits.total > 0 && <Fact value={`${habits.done}/${habits.total}`} label="Habits" />}
          {streak > 0 && <Fact value={`${streak} ${streak === 1 ? "day" : "days"}`} label="Streak" />}
        </dl>
      ) : (
        next && (
          <div className={styles.next}>
            <div className={styles.nextText}>
              <span className={styles.nextLabel}>Up next</span>
              <span className={styles.nextTitle}>{next.task.title}</span>
            </div>
            <button className={styles.doneBtn} onClick={onDone} aria-label={`Mark next task done: ${next.task.title}`}>
              <Check size={18} strokeWidth={2.5} aria-hidden="true" /> Done
            </button>
          </div>
        )
      )}
    </section>
  );
};

export default TodayPanel;
