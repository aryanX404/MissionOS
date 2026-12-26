// The week in review, to be read at a glance: how much was done, day by day,
// per goal and per habit, a year of activity, and one idea for next week. The
// coach's sentences are there to open, not in the way.

import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ChevronDown, ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import ProgressBar from "../../components/ui/ProgressBar";
import DayRing from "../../components/ui/DayRing";
import ActivityGrid from "../../components/ui/ActivityGrid";
import Kitty from "../../components/ui/Logo/Kitty";
import ui from "../../components/ui/ui.module.css";
import styles from "./WeekReview.module.css";
import { getWeekReview, answerWeekSuggestion } from "../../services/reviewService";
import { addDays, formatDay, shortWeekday, todayKey } from "../../utils/date";
import { duration, levelOf, longDay } from "../../utils/days";
import { showToast } from "../../utils/toast";

const VERDICT = { full: "Perfect week", good: "Strong week", some: "Halfway there", low: "Slow week" };

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);
const weekOf = (start) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

const Change = ({ percent, before }) => {
  if (percent == null || before == null) return null;
  const change = percent - before;
  if (!change) return <span className={styles.change}>Same as the week before</span>;
  const Icon = change > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`${styles.change} ${change > 0 ? styles.up : ""}`}>
      <Icon size={16} aria-hidden="true" />
      {Math.abs(change)}% {change > 0 ? "more" : "less"} than the week before
    </span>
  );
};

const Hero = ({ start, week, log, soFar }) => {
  const today = todayKey();
  const planned = log ? sum(log.goals, (g) => g.planned) : week.planned;
  const done = log ? sum(log.goals, (g) => g.done) : week.done;
  const minutes = log ? sum(log.goals, (g) => g.minutesDone || 0) : week.minutes;
  const habitDone = log ? sum(log.habits, (h) => h.done) : sum(Object.values(week.habitDays), (d) => d.length);
  const verdict = week.percent == null ? "No tasks planned" : VERDICT[levelOf(week.percent)];

  return (
    <section className={styles.card}>
      <div className={styles.hero}>
        <div className={styles.bigRing}>
          <DayRing percent={week.percent}>
            <span className={`num ${styles.percent}`}>{week.percent == null ? "–" : `${week.percent}%`}</span>
          </DayRing>
        </div>
        <div className={styles.heroText}>
          <h2>{soFar && week.percent != null ? "This week so far" : verdict}</h2>
          {!soFar && <Change percent={week.percent} before={week.before} />}
          {soFar && <span className={styles.change}>The full review comes on Sunday</span>}
        </div>
      </div>

      <dl className={styles.stats}>
        <div>
          <dt>Tasks done</dt>
          <dd className="num">
            {done}
            <small>/{planned}</small>
          </dd>
        </div>
        <div>
          <dt>Time spent</dt>
          <dd className="num">{duration(minutes)}</dd>
        </div>
        <div>
          <dt>Habit days</dt>
          <dd className="num">
            {habitDone}
            {log && <small>/{sum(log.habits, (h) => h.target)}</small>}
          </dd>
        </div>
      </dl>

      <ol className={styles.days}>
        {weekOf(start).map((day) => {
          const info = week.days[day];
          const result = info?.percent != null ? `${info.percent}% done` : info?.rest ? "rest day" : "no tasks";
          return (
            <li key={day}>
              <Link to={`/calendar/${day}`} className={day > today ? styles.later : ""} aria-label={`${longDay(day)}, ${result}`}>
                <span>{shortWeekday(day)}</span>
                <DayRing percent={info?.percent}>
                  <span className="num">{Number(day.slice(8))}</span>
                </DayRing>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

const Count = ({ done, of, label }) => (
  <span className={`num ${styles.count} ${of > 0 && done >= of ? styles.reached : ""}`} aria-label={`${done} of ${of} ${label}`}>
    {done}
    <small>/{of}</small>
  </span>
);

// More tasks than this and the blocks get too thin to read: show a bar instead
const MAX_BLOCKS = 16;

const goalNote = ({ done, planned, minutesDone }) => {
  const result = done >= planned ? "All done" : done ? `${planned - done} left` : "Not started";
  return minutesDone ? `${result}, ${duration(minutesDone)} spent` : result;
};

const Goals = ({ goals }) => (
  <section className={styles.card}>
    <h2>Goals</h2>
    <ul className={styles.rows}>
      {goals.map((g) => (
        <li key={g.goalId}>
          <Link to={`/goals/${g.goalId}`} className={styles.goal}>
            <span className={styles.rowTop}>
              <span className={styles.about}>
                <span className={styles.name}>{g.title}</span>
                {g.planned > 0 && <span className={styles.muted}>{goalNote(g)}</span>}
              </span>
              <Count done={g.done} of={g.planned} label="tasks" />
            </span>
            {g.planned > MAX_BLOCKS ? (
              <ProgressBar value={pct(g.done, g.planned)} height={16} label={`${g.title}: tasks done`} />
            ) : (
              <span className={styles.blocks} aria-hidden="true">
                {Array.from({ length: g.planned }, (_, i) => (
                  <span key={i} className={i < g.done ? styles.blockDone : styles.block} />
                ))}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

// Done days next to each other join, so a good run looks like one long chain
const Chain = ({ days, done }) => (
  <div className={styles.week} aria-hidden="true">
    {days.map((day, i) => {
      if (!done.includes(day)) return <span key={day} className={styles.day} />;
      const first = !done.includes(days[i - 1]);
      const last = !done.includes(days[i + 1]);
      return (
        <span key={day} className={`${styles.dayDone} ${first ? styles.first : ""} ${last ? styles.last : ""}`}>
          <Check size={17} strokeWidth={3} />
        </span>
      );
    })}
  </div>
);

const Habits = ({ habits, start, habitDays }) => {
  const days = weekOf(start);
  return (
    <section className={styles.card}>
      <h2>Habits</h2>
      <div className={`${styles.week} ${styles.letters}`} aria-hidden="true">
        {days.map((day) => (
          <span key={day}>{shortWeekday(day)}</span>
        ))}
      </div>
      <ul className={styles.rows}>
        {habits.map((h) => (
          <li key={h.habitId} className={styles.habit}>
            <div className={styles.rowTop}>
              <span className={styles.name}>{h.name}</span>
              <Count done={h.done} of={h.target} label="days" />
            </div>
            {/* A habit that was deleted since has no days to show */}
            {habitDays[h.habitId] ? (
              <Chain days={days} done={habitDays[h.habitId]} />
            ) : (
              <ProgressBar value={pct(h.done, h.target)} height={16} label={`${h.name}: days done`} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const NextWeek = ({ log, busy, onAnswer }) => {
  const { suggestion, mostSkipped, summary } = log;
  if (!suggestion?.text && !mostSkipped && !summary.length) return null;

  return (
    <section className={styles.next}>
      <div className={styles.nextHead}>
        <h2>For next week</h2>
        <Kitty className={styles.kitty} />
      </div>
      <div className={styles.says}>
        {suggestion?.text && <p className={styles.suggestion}>{suggestion.text}</p>}
        {suggestion?.state === "open" && (
          <div className={styles.actions}>
            <button type="button" disabled={busy} onClick={() => onAnswer("apply")}>
              Apply
            </button>
            <button type="button" disabled={busy} onClick={() => onAnswer("ignore")}>
              Ignore
            </button>
          </div>
        )}
        {suggestion?.state === "applied" && (
          <p className={styles.applied}>
            <Check size={16} strokeWidth={3} aria-hidden="true" /> Applied to your plan
          </p>
        )}
        {mostSkipped && (
          <p className={styles.skipped}>
            Skipped most: <b>{mostSkipped.kind}</b> tasks, {mostSkipped.count} times
          </p>
        )}
        {summary.length > 0 && (
          <details className={styles.notes}>
            <summary>
              Coach&apos;s notes
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            {summary.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </details>
        )}
      </div>
    </section>
  );
};

const WeekReview = () => {
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ loading: true });
  const [busy, setBusy] = useState(false);
  const wanted = params.get("start") || "";

  useEffect(() => {
    let live = true;
    getWeekReview(wanted || undefined)
      .then((data) => live && setState({ ...data, loading: false }))
      .catch((err) => live && setState({ loading: false, error: err.message }));
    return () => {
      live = false;
    };
  }, [wanted]);

  const { start, log, week, loading, error, notYet } = state;
  const go = (days) => setParams({ start: addDays(start, days) });
  const canGoForward = start && addDays(start, 7) <= todayKey();
  const nothing = !log && !week?.planned;

  const answer = async (action) => {
    try {
      setBusy(true);
      const { log: saved } = await answerWeekSuggestion(start, action);
      setState((prev) => ({ ...prev, log: saved }));
      if (action === "apply") showToast("Updated. Next week's plans use it.");
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <PageHeader title="Week in review" back={{ to: "/dashboard", label: "Today" }} />

      {start && (
        <div className={styles.weekNav}>
          <button type="button" onClick={() => go(-7)} aria-label="Earlier week">
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span className={styles.range}>
            {formatDay(start)} to {formatDay(addDays(start, 6))}
          </span>
          <button type="button" onClick={() => go(7)} disabled={!canGoForward} aria-label="Later week">
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {error && <p className={ui.error}>{error}</p>}
      {loading && <div className={`${ui.skeleton} ${styles.loading}`} aria-label="Putting the week together" />}

      {!loading && !error && (
        <div className={styles.page}>
          {nothing ? (
            <section className={styles.card}>
              <h2>{notYet ? "Nothing planned yet this week" : "Nothing was planned that week"}</h2>
              <Link className={`${ui.btnGhost} ${styles.back}`} to="/dashboard">
                Back to Today
              </Link>
            </section>
          ) : (
            <Hero start={start} week={week} log={log} soFar={notYet} />
          )}
          <ActivityGrid week={start} />
          {log && (
            <>
              <div className={styles.columns}>
                {log.goals.length > 0 && <Goals goals={log.goals} />}
                {log.habits.length > 0 && <Habits habits={log.habits} start={start} habitDays={week.habitDays} />}
              </div>
              <NextWeek log={log} busy={busy} onAnswer={answer} />
            </>
          )}
        </div>
      )}
    </AppShell>
  );
};

export default WeekReview;
