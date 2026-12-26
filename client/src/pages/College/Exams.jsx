import { Fragment, useState } from "react";
import { ChevronDown, MapPin, Plus } from "lucide-react";
import Modal from "../../components/ui/Modal";
import TimeField from "../../components/ui/TimeField";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import NightHint from "./NightHint";
import { tint } from "./tint";
import { deleteExam, saveExam } from "../../services/collegeService";
import { EXAMS, byExamDate, countdown, examLabel } from "../../utils/college";
import { formatDay, toDayKey } from "../../utils/date";
import { clock } from "../../utils/format";

const ExamForm = ({ subject, kind, exam, save, onClose }) => {
  const [form, setForm] = useState({ day: exam?.day || "", time: exam?.time || "", room: exam?.room || "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const run = async (request) => {
    try {
      setSaving(true);
      await save(request);
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    run(saveExam({ subject: subject._id, kind, ...form }));
  };

  return (
    <form className={ui.form} onSubmit={submit}>
      <div className={styles.pair}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="exam-day">Date</label>
          <input id="exam-day" className={ui.input} type="date" required value={form.day} onChange={(e) => set({ day: e.target.value })} />
        </div>
        <TimeField
          id="exam-time"
          label="Time"
          value={form.time}
          onChange={(time) => set({ time })}
          optional
        />
      </div>
      <NightHint time={form.time} onFix={(time) => set({ time })} />
      <div className={ui.field}>
        <label className={ui.label} htmlFor="exam-room">Location</label>
        <input
          id="exam-room"
          className={ui.input}
          value={form.room}
          onChange={(e) => set({ room: e.target.value })}
          placeholder="Exam hall 1"
          maxLength={60}
          autoComplete="off"
        />
      </div>
      <p className={ui.muted}>Only the date is needed. Add the rest when it&apos;s announced.</p>
      {error && <p className={ui.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={ui.btn} type="submit" disabled={saving || !form.day}>
          Save exam
        </button>
        {exam && (
          <button className={ui.btnDanger} type="button" disabled={saving} onClick={() => run(deleteExam(exam._id))}>
            Remove
          </button>
        )}
      </div>
    </form>
  );
};

// Every subject with its date, time and place.
const Schedule = ({ id, label, subjects, exams, today, onPick }) => {
  const examOf = new Map(exams.map((e) => [e.subject, e]));
  return (
    <ul id={id} className={styles.schedule} aria-label={`${label} schedule`}>
      {subjects.map((s) => {
        const exam = examOf.get(s._id);
        return (
          <li key={s._id} className={`${styles.exam} ${styles.tint}`} style={tint(s)}>
            <button onClick={() => onPick(s)} aria-label={`${s.name}, ${label}: ${exam ? `change, ${formatDay(exam.day)}` : "set date"}`}>
              <span className={exam ? styles.examDate : styles.examEmpty}>
                {exam ? (
                  <>
                    <strong className="num">{Number(exam.day.slice(8))}</strong>
                    <span>{formatDay(exam.day, { month: "short" })}</span>
                  </>
                ) : (
                  <Plus size={18} aria-hidden="true" />
                )}
              </span>
              <span className={styles.subjectText}>
                <span className={styles.subjectName}>{s.name}</span>
                {exam ? (
                  <span className={styles.ticketMeta}>
                    <span>
                      {formatDay(exam.day, { weekday: "short" })}
                      {exam.time ? `, ${clock(exam.time)}` : ""}
                    </span>
                    {exam.room && (
                      <span className={styles.room}>
                        <MapPin size={14} aria-hidden="true" /> {exam.room}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className={ui.muted}>Not scheduled</span>
                )}
              </span>
              <span className={styles.examWhen}>{exam ? countdown(exam.day, today) : "Set"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
};

// Four sections, all closed at first; opening one shows its schedule. In a row
// with the schedule below on desktop, an accordion on phones (CSS only).
const Exams = ({ college, now, save, first }) => {
  const { subjects, exams } = college;
  const today = toDayKey(now);
  const [open, setOpen] = useState(first); // kind, or null
  const [editing, setEditing] = useState(null); // subject
  const label = examLabel(open);

  return (
    <>
      <div className={styles.exams}>
        {EXAMS.map(({ value, label: name }) => {
          const set = exams.filter((e) => e.kind === value); // by date
          const next = set.find((e) => e.day >= today);
          const rows = byExamDate(subjects, set);
          const isOpen = open === value;
          return (
            <Fragment key={value}>
              <button
                className={`${styles.examHead} ${isOpen ? styles.examOpen : ""}`}
                aria-expanded={isOpen}
                aria-controls={isOpen ? `exam-${value}` : undefined}
                onClick={() => setOpen(isOpen ? null : value)}
              >
                <span className={styles.examName}>{name}</span>
                <ChevronDown className={styles.examArrow} size={20} aria-hidden="true" />
                <span className={styles.examNext}>
                  <strong className={next ? "" : styles.examNone}>
                    {next ? formatDay(next.day) : set.length ? "Done" : "Not scheduled"}
                  </strong>
                  <span>{next ? countdown(next.day, today) : `${set.length} of ${subjects.length} set`}</span>
                </span>
                {/* One segment per subject, in the order of the schedule, coloured once it has a date */}
                <span className={styles.segments} aria-hidden="true">
                  {rows.map((s) => (
                    <i key={s._id} className={set.some((e) => e.subject === s._id) ? `${styles.tint} ${styles.segmentOn}` : ""} style={tint(s)} />
                  ))}
                </span>
              </button>
              {isOpen && (
                <Schedule id={`exam-${value}`} label={name} subjects={rows} exams={set} today={today} onPick={setEditing} />
              )}
            </Fragment>
          );
        })}
      </div>

      <Modal isOpen={Boolean(editing)} title={editing ? `${editing.name}, ${label}` : ""} onClose={() => setEditing(null)} width={440}>
        {editing && (
          <ExamForm
            subject={editing}
            kind={open}
            exam={exams.find((e) => e.kind === open && e.subject === editing._id)}
            save={save}
            onClose={() => setEditing(null)}
          />
        )}
      </Modal>
    </>
  );
};

export default Exams;
