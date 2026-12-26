// The week as layers: a card, a lane cut into it for each day, and the classes
// lying on the lanes like keys. During the semester it follows the clock: a
// line for now, the running class lit up, and what comes next on top.

import { Fragment } from "react";
import { MapPin } from "lucide-react";
import shared from "./College.module.css";
import styles from "./WeekGrid.module.css";
import { tint } from "./tint";
import { formatDay, toDayKey } from "../../utils/date";
import { clockRange, clockShort } from "../../utils/format";
import { classesOn, daysShown, daysUntil, duration, inTerm, nextClass, toMinutes, toTime } from "../../utils/college";

const LONG_GAP = 30; // minutes; shorter ones aren't worth a line

// The class running now, or the next one.
const NowCard = ({ college, now, subjectOf }) => {
  const today = toDayKey(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const live = classesOn(college, today).find((s) => s.status !== "cancelled" && toMinutes(s.start) <= minute && minute < toMinutes(s.end));
  const next = live ? null : nextClass(college, now);
  const slot = live || next?.slot;
  if (!slot) return null;

  const start = toMinutes(slot.start);
  const length = toMinutes(slot.end) - start;
  const away = next ? daysUntil(next.day, today) : 0;
  const day = away === 0 ? "Today" : away === 1 ? "Tomorrow" : formatDay(next.day, { weekday: "long" });
  const place = slot.room ? ` in ${slot.room}` : "";

  return (
    <section className={`${styles.now} ${live ? styles.nowLive : ""} ${shared.tint}`} style={tint(subjectOf.get(slot.subject))} aria-label={live ? "On now" : "Next class"}>
      <div className={styles.nowText}>
        <h2>{subjectOf.get(slot.subject)?.name}</h2>
        <p>{live ? `On now${place}, until ${clockShort(slot.end)}` : `Next up: ${day} at ${clockShort(slot.start)}${place}`}</p>
      </div>
      {live && (
        <p className={styles.left}>
          <strong className="num">{duration(length - (minute - start))}</strong> left
        </p>
      )}
      {!live && away === 0 && (
        <p className={styles.left}>
          in <strong className="num">{duration(start - minute)}</strong>
        </p>
      )}
      {live && (
        <span className={styles.progress} aria-hidden="true">
          <i style={{ width: `${((minute - start) / length) * 100}%` }} />
        </span>
      )}
    </section>
  );
};

//   day, onDay   the day a phone shows; a computer shows them all
const WeekGrid = ({ college, now, day, onDay, editing, onPick }) => {
  const { slots, subjects } = college;
  const subjectOf = new Map(subjects.map((s) => [s._id, s]));
  const shown = daysShown(slots);
  const visible = shown.some((d) => d.value === day) ? day : 1;

  const today = toDayKey(now);
  const running = inTerm(college, today); // the clock only matters during the semester
  const weekday = now.getDay() || 7;
  const minute = now.getHours() * 60 + now.getMinutes();

  // The hours the grid covers: from the first class to the last, 9 to 5 when empty.
  const from = slots.length ? Math.floor(Math.min(...slots.map((s) => toMinutes(s.start))) / 60) : 9;
  const to = slots.length ? Math.ceil(Math.max(...slots.map((s) => toMinutes(s.end))) / 60) : 17;
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const showLine = running && minute >= from * 60 && minute < to * 60;

  return (
    <>
      {running && <NowCard college={college} now={now} subjectOf={subjectOf} />}

      <div className={styles.dayTabs} role="group" aria-label="Day">
        {shown.map((d) => {
          const count = slots.filter((s) => s.day === d.value).length;
          return (
            <button
              key={d.value}
              type="button"
              className={d.value === visible ? styles.dayOn : ""}
              aria-pressed={d.value === visible}
              aria-label={`${d.long}, ${count} classes`}
              onClick={() => onDay(d.value)}
            >
              {d.short}
              <span className={styles.pips} aria-hidden="true">
                {Array.from({ length: Math.min(count, 5) }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className={styles.week} style={{ "--cols": shown.length, "--hours": hours.length }}>
        <div className={styles.hours} aria-hidden="true">
          {hours.map((h) => (
            <span key={h}>{clockShort(toTime(h * 60))}</span>
          ))}
        </div>

        {shown.map((d, column) => {
          const classes = slots.filter((s) => s.day === d.value).sort((a, b) => a.start.localeCompare(b.start));
          const isToday = running && d.value === weekday;
          return (
            <section
              key={d.value}
              className={`${styles.day} ${isToday ? styles.today : ""} ${d.value === visible ? styles.visible : ""}`}
              aria-label={isToday ? `${d.long}, today` : d.long}
            >
              <h3>{d.short}</h3>
              <div className={styles.lane}>
                {classes.length === 0 && <p className={styles.free}>Nothing on {d.long}. It&apos;s all yours.</p>}
                {isToday && showLine && <span className={styles.line} style={{ "--from": minute / 60 - from }} aria-hidden="true" />}
                {classes.map((slot, i) => {
                  const subject = subjectOf.get(slot.subject);
                  const start = toMinutes(slot.start);
                  const end = toMinutes(slot.end);
                  const gap = i > 0 ? start - toMinutes(classes[i - 1].end) : 0;
                  const state = !isToday ? "" : minute >= end ? styles.over : minute >= start ? styles.live : "";
                  return (
                    <Fragment key={slot._id}>
                      {gap >= LONG_GAP && <p className={styles.gap}>{duration(gap)} free</p>}
                      <button
                        type="button"
                        className={`${styles.key} ${shared.tint} ${end - start < 60 ? styles.short : ""} ${state} ${editing === slot._id ? styles.picked : ""}`}
                        style={{ ...tint(subject), "--from": start / 60 - from, "--length": (end - start) / 60, "--turn": column + i }}
                        onClick={() => onPick(slot)}
                        title="Edit this class"
                      >
                        <strong>{subject?.name}</strong>
                        <span className={styles.when}>{clockRange(slot.start, slot.end)}</span>
                        {slot.room && (
                          <span className={styles.room}>
                            <MapPin size={12} aria-hidden="true" /> {slot.room}
                          </span>
                        )}
                      </button>
                    </Fragment>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
};

export default WeekGrid;
