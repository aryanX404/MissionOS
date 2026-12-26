import { useState } from "react";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import StudentCard from "./StudentCard";
import { SEMESTERS } from "../../utils/college";

// The very first visit: which semester are you in?
const SemesterPicker = ({ name, onPick }) => {
  const [semester, setSemester] = useState(1);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onPick(semester);
    setSaving(false);
  };

  return (
    <form className={styles.picker} onSubmit={submit}>
      <StudentCard name={name} semester={semester} />
      <div className={ui.field}>
        <label className={ui.label} htmlFor="college-semester">
          Which semester are you in?
        </label>
        <select id="college-semester" className={ui.input} value={semester} onChange={(e) => setSemester(Number(e.target.value))} autoFocus>
          {SEMESTERS.map((n) => (
            <option key={n} value={n}>
              Semester {n}
            </option>
          ))}
        </select>
      </div>
      <button className={ui.btn} type="submit" disabled={saving}>
        {saving ? "Saving…" : "Add my subjects"}
      </button>
    </form>
  );
};

export default SemesterPicker;
