import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./RoadmapSection.module.css";
import ui from "../../../../../components/ui/ui.module.css";
import { formatDay, todayKey } from "../../../../../utils/date";
import { statusOf } from "../../../../../utils/tasks";

// One focus item: done by tasks, known already, or still to do. Items you
// already know are skipped by the plan ("Already know this", undoable).
const Item = ({ phase, item, onKnown, busy }) => {
  const known = phase.itemsKnown?.includes(item);
  const done = !known && phase.itemsDone?.includes(item);
  return (
    <li
      className={
        known || done ? `${styles.item} ${styles.itemDone}` : styles.item
      }
    >
      <span className={styles.itemText}>
        {item}
        {done && <span className={styles.itemState}> · done</span>}
        {known && <span className={styles.itemState}> · known</span>}
      </span>
      {phase.status !== "completed" && !done && (
        <button
          className={styles.knowBtn}
          disabled={busy}
          onClick={() => onKnown(phase, item, !known)}
        >
          {known ? "Undo" : "Already know this"}
        </button>
      )}
    </li>
  );
};

const STATE = { done: "Done", missed: "Not finished", now: "Now" };

// This week's tasks by day. Days without tasks yet are left out.
const Days = ({ days }) => {
  const today = todayKey();
  const filled = days.filter((d) => d.tasks.length);
  return (
    <div className={styles.days}>
      {filled.map((d) => (
        <div key={d.day} className={styles.day}>
          <p className={d.day === today ? styles.today : styles.dayName}>
            {d.day === today ? "Today" : formatDay(d.day, { weekday: "short", day: "numeric" })}
          </p>
          <ul>
            {d.tasks.map((t, i) => {
              const status = statusOf(t);
              return (
                <li key={`${i}-${t.title}`} className={status === "done" ? styles.taskDone : undefined}>
                  {t.title}
                  {status === "skipped" && <span className={styles.itemState}> · skipped</span>}
                  {status === "moved" && <span className={styles.itemState}> · moved</span>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p className={styles.dayNote}>Each day&apos;s tasks are planned that morning from this week&apos;s targets.</p>
    </div>
  );
};

const Week = ({ week, days, weekSlot }) => {
  const now = week.status === "now";
  return (
    <li className={`${styles.week} ${styles[`week_${week.status}`] || ""}`}>
      <div className={styles.weekHead}>
        <span>
          Week {week.number} · {formatDay(week.start)} – {formatDay(week.end)}
        </span>
        {STATE[week.status] && <span className={styles.weekState}>{STATE[week.status]}</span>}
      </div>
      {now && weekSlot ? (
        <div className={styles.weekSlot}>{weekSlot}</div>
      ) : (
        <>
          <p className={styles.weekFocus}>{week.focus}</p>
          {week.outcome && <p>{week.outcome}</p>}
        </>
      )}
      {now && <Days days={days} />}
    </li>
  );
};

// The goal's roadmap: months (milestones), each with its weeks, and this
// week's days. Only the current month is open; the others open on tap. It
// changes only through "Adjust plan" (Apply on a diff).
//   months: from getPlan, one per roadmap entry (same order and ids)
//   weekSlot: the card of the running week
const RoadmapSection = ({ roadmap, months, days, onKnown, busyItem, weekSlot, onFill, filling }) => {
  const [open, setOpen] = useState(() => new Set());
  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const byId = new Map(months.map((m) => [m.milestoneId, m]));
  const unplanned = months.some((m) => m.status !== "completed" && !m.outlined);

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <h2>Roadmap</h2>
        {unplanned && (
          <button className={ui.btnGhost} onClick={onFill} disabled={filling}>
            {filling ? "Planning the weeks…" : "Plan every week"}
          </button>
        )}
      </div>

      {roadmap.length === 0 ? (
        <p className={styles.emptyNote}>No milestones yet.</p>
      ) : (
        <ol className={styles.timeline}>
          {roadmap.map((phase) => {
            const current = phase.status === "active";
            const expanded = current || open.has(phase._id);
            const weeks = byId.get(phase._id)?.weeks || [];
            // The card of the running week, even when no week here is "now"
            // (Sunday evening shows the coming one).
            const slotLoose = current && weekSlot && !weeks.some((w) => w.status === "now");
            const covered = phase.focus.filter((i) => phase.itemsDone?.includes(i) || phase.itemsKnown?.includes(i)).length;
            return (
              <li key={phase._id} className={`${styles.phase} ${styles[phase.status]}`}>
                <div className={styles.marker}>
                  {phase.status === "completed" ? <Check size={14} aria-label="Complete" /> : phase.phaseNumber}
                </div>

                <div className={styles.body}>
                  <span className={styles.dates}>
                    {formatDay(phase.startDate)} – {formatDay(phase.endDate)}
                    {weeks.length > 0 && ` · ${weeks.length === 1 ? "1 week" : `${weeks.length} weeks`}`}
                  </span>
                  {current ? (
                    <h3>
                      {phase.title}
                      <span className={styles.now}> (now)</span>
                    </h3>
                  ) : (
                    <button className={styles.toggle} onClick={() => toggle(phase._id)} aria-expanded={expanded}>
                      <h3>{phase.title}</h3>
                      <ChevronDown size={16} className={expanded ? styles.chevOpen : ""} aria-hidden="true" />
                    </button>
                  )}
                  {expanded && phase.description && <p>{phase.description}</p>}
                  {slotLoose && <div className={styles.weekSlot}>{weekSlot}</div>}
                  {expanded && weeks.length > 0 && (
                    <ol className={styles.weeks}>
                      {weeks.map((w) => (
                        <Week key={w.start} week={w} days={days} weekSlot={weekSlot} />
                      ))}
                    </ol>
                  )}
                  {expanded && phase.focus.length > 0 && (
                    <details className={styles.topics}>
                      <summary>
                        Topics ({covered} of {phase.focus.length} covered) <ChevronDown size={16} aria-hidden="true" />
                      </summary>
                      <ul className={styles.items}>
                        {phase.focus.map((item) => (
                          <Item
                            key={item}
                            phase={phase}
                            item={item}
                            onKnown={onKnown}
                            busy={busyItem === `${phase._id}:${item}`}
                          />
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

export default RoadmapSection;
