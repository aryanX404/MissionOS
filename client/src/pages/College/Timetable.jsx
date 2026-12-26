import { useState } from "react";
import { Plus } from "lucide-react";
import Modal from "../../components/ui/Modal";
import TimeField from "../../components/ui/TimeField";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import NightHint from "./NightHint";
import Reminders from "./Reminders";
import WeekGrid from "./WeekGrid";
import { tint } from "./tint";
import { createSlots, deleteSlot, updateSlot } from "../../services/collegeService";
import { DAYS, firstDayShown, toMinutes, toTime } from "../../utils/college";

const LAST_MINUTE = 23 * 60 + 59;

// Build and edit the week: pick a subject, the days, the time and the room.
const Timetable = ({ college, now, save, setup, onBack, onDone }) => {
  const { subjects, slots } = college;
  const blank = { subject: subjects[0]?._id || "", days: [], start: "09:00", end: "10:00", room: "" };
  // Side by side with the week while setting up; in a dialog after that.
  const [inline] = useState(setup);
  const [open, setOpen] = useState(false);
  const [shownDay, setShownDay] = useState(() => firstDayShown(slots, now)); // phone: one day at a time
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null); // slot id
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };

  // Moving the start keeps the length of the class.
  const setStart = (start) => {
    const length = toMinutes(form.end) - toMinutes(form.start);
    return set(length > 0 ? { start, end: toTime(Math.min(LAST_MINUTE, toMinutes(start) + length)) } : { start });
  };

  // A new class can be on several days; an existing one is on one.
  const toggleDay = (day) => {
    if (editing) return set({ days: [day] });
    return set({ days: form.days.includes(day) ? form.days.filter((d) => d !== day) : [...form.days, day] });
  };

  const close = () => {
    setEditing(null);
    setOpen(false);
    setForm(blank);
    setError("");
  };

  const run = async (request, after) => {
    try {
      setSaving(true);
      await save(request);
      setError("");
      after();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const { days, ...rest } = form;
    if (editing) run(updateSlot(editing, { ...rest, day: days[0] }), close);
    // Subject, time and room stay: the next class is often a small change.
    else run(createSlots(form), () => (inline ? setForm((f) => ({ ...f, days: [] })) : close()));
  };

  const edit = (slot) => {
    setEditing(slot._id);
    setForm({ subject: slot.subject, days: [slot.day], start: slot.start, end: slot.end, room: slot.room });
    setError("");
    setOpen(true);
    if (inline) document.getElementById("class-form")?.scrollIntoView({ block: "nearest" });
  };

  if (!subjects.length) {
    return (
      <div className={ui.empty}>
        <p>Add a subject first. Classes are made from your subjects.</p>
        <button className={ui.btn} onClick={onBack}>
          Add subjects
        </button>
      </div>
    );
  }

  const title = editing ? "Edit class" : "Add a class";
  const classForm = (
    <form id="class-form" className={inline ? `${styles.panel} ${ui.form}` : ui.form} onSubmit={submit}>
      {inline && <h2 className={styles.panelTitle}>{title}</h2>}

      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>Subject</legend>
        <div className={styles.choices}>
          {subjects.map((s) => (
            <button
              key={s._id}
              type="button"
              className={`${styles.choice} ${styles.tint} ${form.subject === s._id ? styles.choiceOn : ""}`}
              style={tint(s)}
              aria-pressed={form.subject === s._id}
              onClick={() => set({ subject: s._id })}
            >
              {s.name}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>{editing ? "Day" : "Days"}</legend>
        <div className={styles.days}>
          {DAYS.map((d) => (
            <button
              key={d.value}
              type="button"
              className={form.days.includes(d.value) ? styles.dayOn : styles.day}
              aria-pressed={form.days.includes(d.value)}
              aria-label={d.long}
              onClick={() => toggleDay(d.value)}
            >
              {d.short}
            </button>
          ))}
        </div>
      </fieldset>

      <div className={styles.pair}>
        <TimeField
          id="class-start"
          label="Starts"
          value={form.start}
          onChange={setStart}
        />
        <TimeField
          id="class-end"
          label="Ends"
          value={form.end}
          onChange={(end) => set({ end })}
          after={form.start}
        />
      </div>
      <NightHint time={form.start} onFix={setStart} />

      <div className={ui.field}>
        <label className={ui.label} htmlFor="class-room">Classroom</label>
        <input
          id="class-room"
          className={ui.input}
          value={form.room}
          onChange={(e) => set({ room: e.target.value })}
          placeholder="LH-2, first floor"
          maxLength={60}
          autoComplete="off"
        />
      </div>

      {error && <p className={ui.error} role="alert">{error}</p>}

      <div className={styles.actions}>
        <button className={ui.btn} type="submit" disabled={saving || !form.days.length}>
          {editing ? "Save changes" : form.days.length > 1 ? `Add on ${form.days.length} days` : "Add class"}
        </button>
        {editing && (
          <>
            {inline && (
              <button className={ui.btnGhost} type="button" onClick={close}>
                Cancel
              </button>
            )}
            <button className={ui.btnDanger} type="button" disabled={saving} onClick={() => run(deleteSlot(editing), close)}>
              Remove
            </button>
          </>
        )}
      </div>
    </form>
  );

  return (
    <>
      <div className={inline ? styles.columns : undefined}>
        {inline && classForm}

        <div className={ui.stack}>
          <WeekGrid college={college} now={now} day={shownDay} onDay={setShownDay} editing={editing} onPick={edit} />
          {slots.length > 0 && <p className={ui.muted}>Tap a class to change or remove it.</p>}
          {inline && slots.length > 0 && (
            <button className={`${ui.btnGhost} ${styles.fit}`} onClick={onDone}>
              See my classes
            </button>
          )}
          {!inline && (
            <button
              className={`${ui.btn} ${styles.fit}`}
              onClick={() => {
                setForm({ ...blank, days: [shownDay] });
                setOpen(true);
              }}
            >
              <Plus size={18} aria-hidden="true" /> Add class
            </button>
          )}
          {setup && (
            <button className={`${ui.btnGhost} ${styles.fit}`} onClick={onBack}>
              Back to subjects
            </button>
          )}
        </div>
      </div>
      {slots.length > 0 && <Reminders />}
      {!inline && (
        <Modal isOpen={open} title={title} onClose={close} width={440}>
          {classForm}
        </Modal>
      )}
    </>
  );
};

export default Timetable;
