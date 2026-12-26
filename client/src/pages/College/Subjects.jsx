import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import ConfirmModal from "../../components/ui/ConfirmModal";
import Modal from "../../components/ui/Modal";
import RowMenu from "../../components/ui/RowMenu";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import { tint } from "./tint";
import { createSubject, deleteSubject, updateSubject } from "../../services/collegeService";
import { plural } from "../../utils/college";
import { showToast } from "../../utils/toast";

const EMPTY = { name: "", instructor: "", credits: "3", type: "core" };
const TYPES = [
  { value: "core", label: "Core" },
  { value: "elective", label: "Elective" },
];

const Subjects = ({ college, save, setup, onNext }) => {
  const { subjects, slots } = college;
  // Side by side with the list while setting up; in a dialog after that.
  const [inline] = useState(setup);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // subject id
  const [deleting, setDeleting] = useState(null); // subject
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nameInput = useRef(null);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const reset = () => {
    setForm(EMPTY);
    setEditing(null);
    setOpen(false);
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const data = { ...form, name: form.name.trim(), instructor: form.instructor.trim(), credits: Number(form.credits) };
    try {
      setSaving(true);
      await save(editing ? updateSubject(editing, data) : createSubject(data));
      reset();
      if (inline) nameInput.current?.focus(); // ready for the next one
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const edit = (s) => {
    setEditing(s._id);
    setForm({ name: s.name, instructor: s.instructor, credits: String(s.credits), type: s.type });
    setError("");
    setOpen(true);
    nameInput.current?.focus();
  };

  const remove = async () => {
    const subject = deleting;
    setDeleting(null);
    try {
      await save(deleteSubject(subject._id));
      if (editing === subject._id) reset();
    } catch (err) {
      showToast(`Couldn't delete "${subject.name}". ${err.message}`);
    }
  };

  const title = editing ? "Edit subject" : "Add a subject";
  const subjectForm = (
    <form className={inline ? `${styles.panel} ${ui.form}` : ui.form} onSubmit={submit}>
      {inline && <h2 className={styles.panelTitle}>{title}</h2>}
      <div className={ui.field}>
        <label className={ui.label} htmlFor="subject-name">Subject</label>
        <input
          id="subject-name"
          ref={nameInput}
          className={ui.input}
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Thermodynamics"
          maxLength={80}
          autoComplete="off"
        />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor="subject-instructor">Instructor</label>
        <input
          id="subject-instructor"
          className={ui.input}
          value={form.instructor}
          onChange={(e) => set({ instructor: e.target.value })}
          placeholder="Dr. Rao"
          maxLength={80}
          autoComplete="off"
        />
      </div>
      <div className={styles.pair}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="subject-credits">Credits</label>
          <input
            id="subject-credits"
            className={ui.input}
            type="number"
            min="0"
            max="20"
            step="0.5"
            required
            value={form.credits}
            onChange={(e) => set({ credits: e.target.value })}
          />
        </div>
        <fieldset className={styles.fieldset}>
          <legend className={ui.label}>Type</legend>
          <div className={styles.segment}>
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                className={form.type === t.value ? styles.tabOn : styles.tab}
                aria-pressed={form.type === t.value}
                onClick={() => set({ type: t.value })}
              >
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      {error && <p className={ui.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={ui.btn} type="submit" disabled={!form.name.trim() || saving}>
          {editing ? "Save changes" : "Add subject"}
        </button>
        {inline && editing && (
          <button className={ui.btnGhost} type="button" onClick={reset}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );

  return (
    <div className={inline ? styles.columns : ui.stack}>
      {inline && subjectForm}

      <div className={ui.stack}>
        {subjects.length === 0 ? (
          <div className={ui.empty}>
            <p>Your subjects show up here. Add the ones you have this semester, then build your timetable.</p>
          </div>
        ) : (
          <ul className={inline ? styles.subjects : styles.subjectGrid}>
            {subjects.map((s) => (
              <li key={s._id} className={`${styles.subject} ${styles.tint}`} style={tint(s)}>
                <span className={styles.credits} title={plural(s.credits, "credit")}>
                  <span className="num">{s.credits}</span>
                  <span>cr</span>
                </span>
                <span className={styles.subjectText}>
                  <span className={styles.subjectName}>{s.name}</span>
                  <span className={ui.muted}>
                    {[s.instructor, s.type === "core" ? "Core" : "Elective"].filter(Boolean).join(" · ")}
                  </span>
                  {!inline && <span className={ui.muted}>{plural(slots.filter((c) => c.subject === s._id).length, "class")} a week</span>}
                </span>
                <RowMenu
                  label={`More for: ${s.name}`}
                  items={[
                    { label: "Edit", onSelect: () => edit(s) },
                    { label: "Delete", danger: true, onSelect: () => setDeleting(s) },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}

        {setup && subjects.length > 0 && (
          <button className={ui.btn} onClick={onNext}>
            Build my timetable
          </button>
        )}

        {!inline && (
          <button className={`${ui.btnGhost} ${styles.fit}`} onClick={() => setOpen(true)}>
            <Plus size={18} aria-hidden="true" /> Add subject
          </button>
        )}
      </div>

      {!inline && (
        <Modal isOpen={open} title={title} onClose={reset} width={440}>
          {subjectForm}
        </Modal>
      )}

      <ConfirmModal
        isOpen={Boolean(deleting)}
        title={`Delete ${deleting?.name}?`}
        message="Its classes, attendance and exams are deleted too. This can't be undone."
        confirmText="Delete subject"
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};

export default Subjects;
