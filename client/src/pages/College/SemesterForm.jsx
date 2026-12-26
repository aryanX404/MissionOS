import { useState } from "react";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import ChoiceField from "./ChoiceField";
import { DEGREES, branchesOf, isListed, semestersOf, upTo } from "../../utils/degrees";

const datesOf = (terms, semester) => {
  const term = terms.find((t) => t.semester === semester);
  return { start: term?.start || "", end: term?.end || "" };
};

// The college, degree, branch, semester and its dates. `children` can show the choice as it's made
// (the ID card on the first visit). onSave gets
// { college, degree, branch, semester, start, end }.
const SemesterForm = ({ college = "", degree = "", branch = "", semester: initial, terms = [], submitLabel, onSave, children }) => {
  const [form, setForm] = useState({ college, degree, branch, semester: initial, ...datesOf(terms, initial) });
  // What they last picked, so passing through a shorter degree doesn't lose it.
  const [picked, setPicked] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };

  const semesterPatch = (semester) => (semester === form.semester ? {} : { semester, ...datesOf(terms, semester) });

  const changeDegree = (next) => {
    const listed = (d) => branchesOf(d).some((b) => b.value === form.branch);
    set({
      degree: next,
      // A branch from the old list goes, unless the new degree has it too.
      branch: listed(form.degree) && !listed(next) ? "" : form.branch,
      ...semesterPatch(Math.min(picked, semestersOf(next))),
    });
  };

  const changeSemester = (semester) => {
    setPicked(semester);
    set(semesterPatch(semester));
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await onSave(form);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={ui.form} onSubmit={submit}>
      {children?.(form)}
      <div className={ui.field}>
        <label className={ui.label} htmlFor="college-name">College, short name</label>
        <input
          id="college-name"
          className={ui.input}
          value={form.college}
          onChange={(e) => set({ college: e.target.value })}
          placeholder="IIITDM Jabalpur"
          maxLength={40}
          autoComplete="off"
        />
      </div>
      <div className={styles.pair}>
        <ChoiceField id="college-degree" label="Degree" value={form.degree} options={DEGREES} onChange={changeDegree} placeholder="B.Pharm" maxLength={24} />
        {form.degree && (
          <ChoiceField
            key={isListed(form.degree) ? form.degree : "typed"}
            id="college-branch"
            label="Branch"
            value={form.branch}
            options={branchesOf(form.degree)}
            onChange={(value) => set({ branch: value })}
            placeholder="Your field"
            maxLength={32}
          />
        )}
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor="college-semester">Semester</label>
        <select
          id="college-semester"
          className={ui.input}
          value={form.semester}
          onChange={(e) => changeSemester(Number(e.target.value))}
        >
          {upTo(semestersOf(form.degree)).map((n) => (
            <option key={n} value={n}>
              Semester {n}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.pair}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="term-start">Starts on</label>
          <input id="term-start" className={ui.input} type="date" value={form.start} required={Boolean(form.end)} onChange={(e) => set({ start: e.target.value })} />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="term-end">Ends on</label>
          <input
            id="term-end"
            className={ui.input}
            type="date"
            value={form.end}
            min={form.start || undefined}
            required={Boolean(form.start)}
            onChange={(e) => set({ end: e.target.value })}
          />
        </div>
      </div>
      <p className={ui.muted}>Classes, reminders and attendance only run between these dates.</p>
      {error && <p className={ui.error} role="alert">{error}</p>}
      <button className={ui.btn} type="submit" disabled={saving}>
        {saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
};

export default SemesterForm;
