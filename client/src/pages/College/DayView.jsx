import { useState } from "react";
import { CalendarRange, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import Confetti from "../../components/ui/Confetti";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import Attendance from "./Attendance";
import Reminders from "./Reminders";
import { tint } from "./tint";
import { addDays, formatDay, toDayKey } from "../../utils/date";
import { clockShort } from "../../utils/format";
import { flagOnce } from "../../utils/flags";
import { showToast } from "../../utils/toast";
import {
  afterMissing,
  agendaOn,
  attendanceOf,
  classesOn,
  countdown,
  daysUntil,
  duration,
  examLabel,
  inTerm,
  isExamSoon,
  mondayOf,
  nextClass,
  plural,
  termText,
  toMinutes,
} from "../../utils/college";

const STAMPS = { present: "Present", absent: "Absent", cancelled: "No class" };
const EARLY = 15; // a class can be marked from 15 minutes before it starts

// One class as a ticket. The stub on the right is punched when it's marked.
const Ticket = ({ slot, subject, day, today, minute, stats, target, onMark }) => {
  const start = toMinutes(slot.start);
  const end = toMinutes(slot.end);
  const isToday = day === today;
  const live = isToday && minute >= start && minute < end;
  const open = day < today || (isToday && minute >= start - EARLY);
  const drop = isToday && !slot.status ? afterMissing(stats, target) : null;

  let stub;
  if (slot.status) {
    stub = (
      <button className={`${styles.stamp} ${styles[slot.status]}`} onClick={() => onMark(null)} aria-label={`Marked ${STAMPS[slot.status]}. Undo`} title="Tap to undo">
        {STAMPS[slot.status]}
      </button>
    );
  } else if (open) {
    stub = (
      <>
        <button className={styles.present} onClick={() => onMark("present")}>
          Present
        </button>
        <button className={styles.absent} onClick={() => onMark("absent")}>
          Absent
        </button>
        <button className={styles.noClass} onClick={() => onMark("cancelled")}>
          No class
        </button>
      </>
    );
  } else {
    stub = (
      <>
        {isToday && <span className={styles.countdown}>in {duration(start - minute)}</span>}
        {isToday && (
          <button className={styles.noClass} onClick={() => onMark("cancelled")}>
            No class
          </button>
        )}
        {!isToday && <span className={ui.muted}>{duration(end - start)}</span>}
      </>
    );
  }

  return (
    <li className={`${styles.ticket} ${styles.tint} ${live ? styles.live : ""}`} style={tint(subject)}>
      <div className={`num ${styles.time}`}>
        <strong>{clockShort(slot.start)}</strong>
        <span>to {clockShort(slot.end)}</span>
      </div>
      <div className={styles.ticketBody}>
        <h3>{subject?.name}</h3>
        <p className={styles.ticketMeta}>
          {subject?.instructor && <span>{subject.instructor}</span>}
          {slot.room && (
            <span className={styles.room}>
              <MapPin size={14} aria-hidden="true" /> {slot.room}
            </span>
          )}
        </p>
        {live && <p className={styles.liveText}>On now, ends in {duration(end - minute)}</p>}
        {drop !== null && (
          <p className={styles.drop}>
            Miss this one and you&apos;re at <span className="num">{drop}%</span>
          </p>
        )}
      </div>
      <div className={`${styles.stub} ${open && !slot.status ? "" : styles.stubQuiet}`} role="group" aria-label={`Attendance for ${subject?.name}, ${clockShort(slot.start)}`}>
        {stub}
      </div>
    </li>
  );
};

// An exam stands out from the classes: a solid card in the subject's colour.
// Tapping it opens the exam's schedule.
const ExamCard = ({ exam, subject, over, today, onOpen }) => (
  <li className={`${styles.examCard} ${styles.tint} ${over ? styles.examOver : ""}`} style={tint(subject)}>
    <button onClick={onOpen}>
      <span className={`num ${styles.examTime}`}>{exam.time ? clockShort(exam.time) : "Time not set"}</span>
      <span className={styles.examBody}>
        <span className={styles.examKind}>{examLabel(exam.kind)}</span>
        <strong>{subject?.name}</strong>
        <span className={styles.room}>
          <MapPin size={14} aria-hidden="true" /> {exam.room || "Location not set"}
        </span>
      </span>
      <span className={styles.examLeft}>{over ? "Done" : countdown(exam.day, today)}</span>
    </button>
  </li>
);

// Before the first day or after the last one, in place of today's classes.
const OffSemester = ({ college, today, now, subjectOf, onFirstDay }) => {
  const days = daysUntil(college.start, today);
  if (days <= 0) {
    return (
      <div className={styles.quiet}>
        <p>Semester {college.semester} is over</p>
      </div>
    );
  }
  const opening = agendaOn(college, college.start, now).find((item) => item.slot)?.slot;
  return (
    <div className={styles.offSemester}>
      <p className={styles.daysToGo}>
        <strong className="num">{days}</strong> {days === 1 ? "day" : "days"} to go
      </p>
      <div className={styles.offText}>
        <p>
          Semester {college.semester} starts {formatDay(college.start, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        {opening && (
          <p className={ui.muted}>
            First class: {subjectOf.get(opening.subject)?.name}, {clockShort(opening.start)}
            {opening.room ? ` in ${opening.room}` : ""}
          </p>
        )}
      </div>
      <button className={ui.btnGhost} onClick={onFirstDay}>
        See first day
      </button>
    </div>
  );
};

const DayView = ({ college, now, onMark, onTarget, onDates, onExams }) => {
  const today = toDayKey(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const [picked, setPicked] = useState(null); // null follows today, also past midnight
  const [celebrate, setCelebrate] = useState(false);
  const day = picked || today;
  const monday = mondayOf(day);
  // Weeks can be browsed from the semester's start (or today, if that's
  // earlier) to its end or the last exam. Without dates, up to this week.
  const lastExam = college.exams.at(-1)?.day || "";
  const firstDay = college.start && college.start < today ? college.start : today;
  const lastDay = [college.end || today, lastExam, today].sort().at(-1);
  const first = !college.start || monday > firstDay;
  const more = addDays(monday, 7) <= lastDay;

  const subjectOf = new Map(college.subjects.map((s) => [s._id, s]));
  const statsOf = new Map(
    college.subjects.map((s) => [s._id, attendanceOf(college.marks.filter((m) => m.subject === s._id), college.target)]),
  );
  const classes = classesOn(college, day);
  const agenda = agendaOn(college, day, now);
  const offSemester = day === today && !inTerm(college, today);
  const soonExam = college.exams.find((e) => isExamSoon(e, today));
  const next = nextClass(college, now);

  const mark = (slot, status) => {
    onMark(slot, day, status);
    if (day !== today || status !== "present") return;
    // Every class of the day attended: worth a small party, once.
    const held = classes.map((c) => (c._id === slot._id ? status : c.status)).filter((s) => s !== "cancelled");
    if (held.length > 1 && held.every((s) => s === "present") && flagOnce(`full-house-${day}`)) {
      setCelebrate(true);
      showToast("Full house. You made every class today.");
    }
  };

  const goWeek = (weeks) => {
    const target = addDays(monday, weeks * 7);
    setPicked(target === mondayOf(today) ? null : target);
  };

  return (
    <>
      {!college.start && (
        <div className={styles.reminders}>
          <CalendarRange size={20} aria-hidden="true" />
          <p>When does semester {college.semester} start and end? Classes will show only in between.</p>
          <button className={ui.btn} onClick={onDates}>
            Set dates
          </button>
        </div>
      )}
      <Reminders quiet />

      {soonExam && soonExam.day !== day && (
        <button className={styles.nextExam} onClick={() => setPicked(soonExam.day === today ? null : soonExam.day)}>
          <span>
            <strong>{examLabel(soonExam.kind)}</strong> {subjectOf.get(soonExam.subject)?.name}
          </span>
          <span className={styles.examWhen}>{countdown(soonExam.day, today)}</span>
        </button>
      )}

      <div className={styles.classesPage}>
        <section className={styles.dayView} aria-label="Classes">
          {celebrate && <Confetti />}
          <div className={styles.calendar}>
            <div className={styles.calendarHead}>
              <div>
                <h2>{day === today ? "Today" : formatDay(day, { weekday: "long" })}</h2>
                <p>{formatDay(day, { ...(day === today && { weekday: "long" }), day: "numeric", month: "long" })}</p>
              </div>
              {day !== today && (
                <button className={styles.toToday} onClick={() => setPicked(null)}>
                  Today
                </button>
              )}
              <button className={styles.arrow} onClick={() => goWeek(-1)} disabled={!first} aria-label="Previous week">
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button className={styles.arrow} onClick={() => goWeek(1)} disabled={!more} aria-label="Next week">
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.strip}>
              {Array.from({ length: 7 }, (_, i) => {
                const key = addDays(monday, i);
                const list = classesOn(college, key).filter((c) => c.status !== "cancelled");
                const waiting = key <= today ? list.filter((c) => !c.status && (key < today || toMinutes(c.end) <= minute)).length : 0;
                const exams = college.exams.filter((e) => e.day === key);
                const label = formatDay(key, { weekday: "long", day: "numeric", month: "short" });
                return (
                  <button
                    key={key}
                    className={`${styles.date} ${key === day ? styles.dateOn : ""} ${key === today ? styles.dateToday : ""} ${inTerm(college, key) ? "" : styles.dateOut}`}
                    aria-pressed={key === day}
                    aria-label={`${label}, ${plural(list.length, "class")}${exams.length ? `, ${plural(exams.length, "exam")}` : ""}${waiting ? `, ${waiting} not marked` : ""}`}
                    onClick={() => setPicked(key === today ? null : key)}
                  >
                    <span>{formatDay(key, { weekday: "short" })}</span>
                    <strong className="num">{Number(key.slice(8))}</strong>
                    <span className={styles.dots} aria-hidden="true">
                      {exams.map((e) => (
                        <i key={e._id} className={styles.dot_exam} />
                      ))}
                      {list.map((c) => (
                        <i key={c._id} className={c.status ? styles[`dot_${c.status}`] : ""} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {offSemester && <OffSemester college={college} today={today} now={now} subjectOf={subjectOf} onFirstDay={() => setPicked(college.start)} />}

          {agenda.length === 0 && !offSemester && (
            <div className={styles.quiet}>
              <p>{!inTerm(college, day) ? `Outside semester ${college.semester}` : day === today ? "No classes today" : "No classes"}</p>
              {!inTerm(college, day) && <p>{termText(college)}</p>}
              {day === today && next && (
                <p>
                  Next: {subjectOf.get(next.slot.subject)?.name}, {formatDay(next.day, { weekday: "long" })} at {clockShort(next.slot.start)}
                </p>
              )}
            </div>
          )}

          {agenda.length > 0 && (
            <ul className={styles.tickets}>
              {agenda.map(({ slot, exam, over }) =>
                exam ? (
                  <ExamCard key={exam._id} exam={exam} subject={subjectOf.get(exam.subject)} over={over} today={today} onOpen={() => onExams(exam.kind)} />
                ) : (
                  <Ticket
                    key={slot._id}
                    slot={slot}
                    subject={subjectOf.get(slot.subject)}
                    day={day}
                    today={today}
                    minute={minute}
                    stats={statsOf.get(slot.subject)}
                    target={college.target}
                    onMark={(status) => mark(slot, status)}
                  />
                ),
              )}
            </ul>
          )}
        </section>

        {/* Nothing to attend before the first day */}
        {!(college.start > today) && <Attendance college={college} statsOf={statsOf} onTarget={onTarget} />}
      </div>
    </>
  );
};

export default DayView;
