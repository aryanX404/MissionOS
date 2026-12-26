// The calendar: one month of round dates. The ring around a date shows how
// much of that day was done; small icons show where a goal or habit started.
// Tap a date to open that day. "Mark busy days" switches to choosing days
// (tap or drag), so the plan can work around them.

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Repeat, Target } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import DayRing from "../../components/ui/DayRing";
import ui from "../../components/ui/ui.module.css";
import styles from "./Calendar.module.css";
import MarkForm from "./MarkForm";
import LateGoals from "./LateGoals";
import { clearDays, getCalendar } from "../../services/availabilityService";
import { getDays } from "../../services/dayService";
import { addDays, fromDayKey, toDayKey, todayKey } from "../../utils/date";
import { AMOUNT_LABEL, longDay, markName } from "../../utils/days";
import { showToast } from "../../utils/toast";
import { forget } from "../../utils/cache";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// "2026-12" + 1 -> "2027-01"
const shiftMonth = (month, by) => {
  const d = fromDayKey(`${month}-01`);
  d.setMonth(d.getMonth() + by);
  return toDayKey(d).slice(0, 7);
};

const daysOf = (month) => {
  const first = `${month}-01`;
  const count = Math.round((fromDayKey(`${shiftMonth(month, 1)}-01`) - fromDayKey(first)) / 86400000);
  return Array.from({ length: count }, (_, i) => addDays(first, i));
};

const between = (a, b) => {
  const [from, to] = a <= b ? [a, b] : [b, a];
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const describe = (day, info, mark) =>
  [
    longDay(day),
    info?.percent != null && `${info.percent}% done`,
    info?.rest && info.percent == null && "rest day",
    info?.goals > 0 && `${count(info.goals, "goal")} started`,
    info?.habits > 0 && `${count(info.habits, "habit")} started`,
    mark && `${markName(mark)}, ${AMOUNT_LABEL[mark.amount].toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(", ");

const Calendar = () => {
  const today = todayKey();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const asked = params.get("month");
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked || "") ? asked : today.slice(0, 7);
  const days = daysOf(month);
  const from = days[0];
  const last = days[days.length - 1];
  const lead = (fromDayKey(from).getDay() + 6) % 7; // empty cells before the 1st

  const [data, setData] = useState({ month: null, info: {}, marks: {}, weekly: {} });
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [changes, setChanges] = useState([]);
  const [busy, setBusy] = useState(false);
  const drag = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    let current = true;
    Promise.all([getDays(from, last), getCalendar(from, 6)])
      .then(([info, view]) => {
        if (!current) return;
        setData({ month, info, marks: view.days, weekly: view.weekly });
        setError("");
      })
      .catch((err) => current && setError(err.message));
    return () => {
      current = false;
    };
  }, [month, from, last]);

  const ready = data.month === month;
  const info = ready ? data.info : {};
  const marks = ready ? data.marks : {};
  const picked = [...selected].sort();

  const goTo = (next) => {
    setSelected(new Set());
    setParams(next === today.slice(0, 7) ? {} : { month: next }, { replace: true });
  };

  // ---- Choosing days: tap to add or remove one, drag for a run of days ----
  const apply = (to) => {
    const { anchor, base, mode } = drag.current;
    const next = new Set(base);
    between(anchor, to)
      .filter((d) => d >= today)
      .forEach((d) => (mode === "add" ? next.add(d) : next.delete(d)));
    drag.current.last = to;
    setSelected(next);
    return next;
  };

  const onPointerDown = (e) => {
    const day = e.target.closest("[data-day]")?.dataset.day;
    if (!marking || !day || day < today) return;
    e.preventDefault();
    drag.current = { anchor: day, base: selected, mode: selected.has(day) ? "remove" : "add", last: day };
    apply(day);
  };

  const onPointerMove = (e) => {
    if (!drag.current) return;
    const day = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-day]")?.dataset.day;
    if (day && day !== drag.current.last) apply(day);
  };

  const onPointerUp = () => {
    if (!drag.current) return;
    const chosen = apply(drag.current.last);
    drag.current = null;
    if (chosen.size) setTimeout(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  };

  // A pointer has already chosen the day; this is for the keyboard and for
  // opening a day.
  const onDay = (e, day) => {
    if (!marking) {
      navigate(`/calendar/${day}`);
      return;
    }
    if (e.detail !== 0 || day < today) return;
    const next = new Set(selected);
    if (!next.delete(day)) next.add(day);
    setSelected(next);
  };

  const stopMarking = useCallback(() => {
    setMarking(false);
    setSelected(new Set());
  }, []);

  const onMarked = (result) => {
    setData((d) => ({ ...d, marks: result.days, weekly: result.weekly }));
    setChanges(result.changes || []);
    stopMarking();
  };

  const stopWeekly = async (weekday) => {
    // The next such weekday from today clears the rule.
    const todayWeekday = fromDayKey(today).getDay() || 7;
    setBusy(true);
    try {
      onMarked(await clearDays([addDays(today, (weekday - todayWeekday + 7) % 7)], from));
      forget("goals");
      showToast("Stopped.");
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // This month so far. Today only counts once it's finished.
  const finished = days.filter((d) => info[d]?.percent != null && (d < today || info[d].percent === 100)).map((d) => info[d].percent);
  const full = finished.filter((p) => p === 100).length;
  const average = finished.length ? Math.round(finished.reduce((a, b) => a + b, 0) / finished.length) : null;
  const weekly = Object.entries(data.weekly || {}).sort(([a], [b]) => a - b);

  return (
    <AppShell>
      <PageHeader title="Calendar" back={{ to: "/dashboard", label: "Today" }}>
        <button className={ui.btnGhost} onClick={marking ? stopMarking : () => setMarking(true)} disabled={!ready}>
          {marking ? "Cancel" : "Mark busy days"}
        </button>
      </PageHeader>

      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
      <LateGoals changes={changes} onDismiss={(id) => setChanges((list) => list.filter((c) => c.goalId !== id))} />

      <div className={styles.layout}>
        <section className={styles.calendar} aria-label={fromDayKey(from).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}>
          <div className={styles.monthRow}>
            <h2>{fromDayKey(from).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h2>
            {month !== today.slice(0, 7) && (
              <button className={styles.textBtn} onClick={() => goTo(today.slice(0, 7))}>
                This month
              </button>
            )}
            <button className={styles.arrow} onClick={() => goTo(shiftMonth(month, -1))} aria-label="Previous month">
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button className={styles.arrow} onClick={() => goTo(shiftMonth(month, 1))} aria-label="Next month">
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>

          {marking && (
            <p className={styles.help} role="status">
              Tap or drag the days when you&apos;ll have less time.
            </p>
          )}

          <div className={styles.weekdays} aria-hidden="true">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div
            className={`${styles.grid} ${marking ? styles.marking : ""}`}
            aria-busy={!ready}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {days.map((day, i) => {
              const it = info[day];
              const mark = day >= today ? marks[day] : null;
              const on = selected.has(day);
              return (
                <button
                  key={day}
                  type="button"
                  data-day={day}
                  className={[styles.day, day === today && styles.today, day > today && styles.future, on && styles.selected].filter(Boolean).join(" ")}
                  style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
                  aria-label={describe(day, it, mark)}
                  aria-current={day === today ? "date" : undefined}
                  aria-pressed={marking ? on : undefined}
                  disabled={marking && day < today}
                  onClick={(e) => onDay(e, day)}
                >
                  <DayRing percent={it?.percent}>
                    <span className={`num ${styles.date}`}>{i + 1}</span>
                  </DayRing>
                  <span className={styles.under} aria-hidden="true">
                    {it?.goals > 0 && <Target size={12} className={styles.goalIcon} />}
                    {it?.habits > 0 && <Repeat size={12} className={styles.habitIcon} />}
                    {it?.rest && it.percent == null && !mark && <span className={styles.tag}>Rest</span>}
                    {mark && <span className={`${styles.tag} ${styles[mark.amount]}`}>{markName(mark)}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className={styles.side}>
          {picked.length > 0 && (
            <section ref={panelRef} className={styles.panel} aria-label="Mark the chosen days">
              <h2>
                {picked.length === 1
                  ? longDay(picked[0])
                  : picked.length === between(picked[0], picked[picked.length - 1]).length
                    ? `${longDay(picked[0])} to ${longDay(picked[picked.length - 1])}`
                    : `${picked.length} days`}
              </h2>
              <MarkForm key={picked.join()} days={picked} marks={marks} from={from} onDone={onMarked} onCancel={stopMarking} />
            </section>
          )}

          {!marking && (
            <>
              {average != null && (
                <dl className={styles.facts}>
                  <div>
                    <dt>Full days</dt>
                    <dd className="num">
                      {full} of {finished.length}
                    </dd>
                  </div>
                  <div>
                    <dt>Average day</dt>
                    <dd className="num">{average}%</dd>
                  </div>
                </dl>
              )}

              <ul className={styles.legend}>
                {[
                  [100, "Everything done"],
                  [80, "Most of it"],
                  [50, "About half"],
                  [20, "Only a little"],
                ].map(([percent, words]) => (
                  <li key={words}>
                    <span className={styles.sample}>
                      <DayRing percent={percent} />
                    </span>
                    {words}
                  </li>
                ))}
                <li>
                  <span className={styles.sample}>
                    <Target size={15} className={styles.goalIcon} aria-hidden="true" />
                  </span>
                  A goal started
                </li>
                <li>
                  <span className={styles.sample}>
                    <Repeat size={15} className={styles.habitIcon} aria-hidden="true" />
                  </span>
                  A habit started
                </li>
              </ul>
            </>
          )}

          {!marking && weekly.length > 0 && (
            <section className={styles.weekly}>
              <h2>Busy every week</h2>
              <ul>
                {weekly.map(([w, mark]) => (
                  <li key={w}>
                    <span>
                      {WEEKDAYS[w - 1]}: {markName(mark)}, {AMOUNT_LABEL[mark.amount].toLowerCase()}
                    </span>
                    <button className={styles.textBtn} disabled={busy} onClick={() => stopWeekly(Number(w))}>
                      Stop
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </AppShell>
  );
};

export default Calendar;
