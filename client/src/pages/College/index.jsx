// College (students only): pick a semester, add subjects, build the weekly
// timetable, then punch each class's ticket present or absent. Exams have
// their own tab.
// Setup is not a separate mode: the step shown follows from what's missing.
import { useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import AppShell from "../../layouts/AppShell";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import ui from "../../components/ui/ui.module.css";
import styles from "./College.module.css";
import DayView from "./DayView";
import Exams from "./Exams";
import SemesterForm from "./SemesterForm";
import StudentCard from "./StudentCard";
import Spi from "./Spi";
import Subjects from "./Subjects";
import Timetable from "./Timetable";
import useCached from "../../hooks/useCached";
import useNow from "../../hooks/useNow";
import useUser from "../../hooks/useUser";
import { getCollege, saveCollegeProfile, updateSubject } from "../../services/collegeService";
import { flushOutbox, sendOrQueue } from "../../utils/outbox";
import { makeSyncQueue } from "../../utils/syncQueue";
import { showToast } from "../../utils/toast";
import { COLLEGE_KEY, isStudent, prepareCollege } from "../../utils/college";

const STEPS = ["Semester", "Subjects", "Timetable"];
const VIEWS = [
  { value: "classes", label: "Classes" },
  { value: "timetable", label: "Timetable" },
  { value: "exams", label: "Exams" },
  { value: "spi", label: "SPI" },
  { value: "subjects", label: "Subjects" },
];

// Marks made offline are sent first, so the fresh copy already has them.
const fetchCollege = () => flushOutbox().then(getCollege);

const Steps = ({ current }) => (
  <ol className={styles.steps} aria-label={`Setup, step ${current + 1} of ${STEPS.length}`}>
    {STEPS.map((step, i) => (
      <li key={step} className={i < current ? styles.stepDone : i === current ? styles.stepNow : ""} aria-current={i === current ? "step" : undefined}>
        <span className="num">{i + 1}</span> {step}
      </li>
    ))}
  </ol>
);

const College = () => {
  const user = useUser();
  const [data, setCollege, { loading, error }] = useCached(COLLEGE_KEY, fetchCollege);
  const [params, setParams] = useSearchParams();
  const [queue] = useState(makeSyncQueue);
  const [editingTerm, setEditingTerm] = useState(false);
  const now = useNow();
  const college = useMemo(() => data && prepareCollege(data), [data]);

  if (!isStudent(user)) return <Navigate to="/dashboard" replace />;

  // Runs a change on the server and shows the overview it returns. Errors go
  // to the form that asked.
  const save = async (request) => setCollege(await request);

  const setLocalMark = (slot, day, status) =>
    setCollege((prev) => {
      const rest = prev.marks.filter((m) => !(m.slot === slot._id && m.day === day));
      const { _id, subject, start, end, room } = slot;
      return { ...prev, marks: status ? [...rest, { slot: _id, day, status, subject, start, end, room }] : rest };
    });

  // Instant; saved in the background, and put back with a toast if that fails.
  const mark = (slot, day, status) => {
    setLocalMark(slot, day, status);
    queue.set(
      `${slot._id}:${day}`,
      slot.status,
      status,
      (value) => sendOrQueue("mark", `mark:${slot._id}:${day}`, { slot: slot._id, day, status: value }),
      (saved, err) => {
        setLocalMark(slot, day, saved);
        showToast(`Couldn't save that. ${err.message}`);
      },
    );
  };

  // Expected grade, "" to clear it. Instant, like the attendance marks.
  const grade = (subject, value) => {
    const show = (g) =>
      setCollege((prev) => ({ ...prev, subjects: prev.subjects.map((s) => (s._id === subject._id ? { ...s, grade: g } : s)) }));
    show(value);
    queue.set(`grade:${subject._id}`, subject.grade || "", value, (g) => updateSubject(subject._id, { grade: g }), (saved, err) => {
      show(saved);
      showToast(`Couldn't save that. ${err.message}`);
    });
  };

  // { college, degree, branch, semester, start, end }; the form shows any error.
  const saveTerm = async (term) => {
    const before = college.semester;
    await save(saveCollegeProfile(term));
    setEditingTerm(false);
    if (before && before !== term.semester) showToast(`Semester ${term.semester}. Semester ${before} is kept if you switch back.`);
  };

  const changeTarget = (target) => {
    const before = college.target;
    setCollege((prev) => ({ ...prev, target }));
    saveCollegeProfile({ target }).catch((err) => {
      setCollege((prev) => ({ ...prev, target: before }));
      showToast(err.message);
    });
  };

  const go = (view) => setParams({ view }, { replace: true });

  if (!college) {
    return (
      <AppShell>
        <PageHeader title="College" />
        {error && <p className={ui.error}>{error}</p>}
        {loading && (
          <div aria-busy="true" aria-label="Loading your classes" className={ui.stack}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={ui.skeleton} style={{ height: 96 }} />
            ))}
          </div>
        )}
      </AppShell>
    );
  }

  if (!college.semester) {
    return (
      <AppShell>
        <PageHeader title="College" subtitle="Your classes, reminders and attendance in one place." />
        <Steps current={0} />
        <div className={styles.picker}>
          <SemesterForm semester={1} submitLabel="Add my subjects" onSave={saveTerm}>
            {(term) => <StudentCard name={user.name} {...term} />}
          </SemesterForm>
        </div>
      </AppShell>
    );
  }

  const ready = data.slots.length > 0 || data.marks.length > 0;
  const asked = params.get("view");
  const allowed = ready ? VIEWS.map((v) => v.value) : college.subjects.length ? ["subjects", "timetable"] : ["subjects"];
  const view = allowed.includes(asked) ? asked : ready ? "classes" : "subjects";

  return (
    <AppShell>
      <StudentCard
        name={user.name}
        college={college.college}
        degree={college.degree}
        branch={college.branch}
        semester={college.semester}
        subjects={college.subjects}
        onEdit={() => setEditingTerm(true)}
      />

      {ready ? (
        <div className={styles.tabs} role="group" aria-label="College pages">
          {VIEWS.map((v) => (
            <button key={v.value} className={view === v.value ? styles.tabOn : styles.tab} aria-pressed={view === v.value} onClick={() => go(v.value)}>
              {v.label}
            </button>
          ))}
        </div>
      ) : (
        <Steps current={view === "timetable" ? 2 : 1} />
      )}

      {view === "classes" && (
        <DayView
          college={college}
          now={now}
          onMark={mark}
          onTarget={changeTarget}
          onDates={() => setEditingTerm(true)}
          onExams={(kind) => setParams({ view: "exams", exam: kind }, { replace: true })}
        />
      )}
      {view === "timetable" && <Timetable college={college} now={now} save={save} setup={!ready} onBack={() => go("subjects")} onDone={() => go("classes")} />}
      {view === "exams" && <Exams college={college} now={now} save={save} first={params.get("exam")} />}
      {view === "spi" && <Spi college={college} onGrade={grade} />}
      {view === "subjects" && (
        <Subjects college={college} save={save} setup={!ready} onNext={() => go("timetable")} />
      )}

      <Modal isOpen={editingTerm} title="College details" onClose={() => setEditingTerm(false)} width={440}>
        <SemesterForm
          college={college.college}
          degree={college.degree}
          branch={college.branch}
          semester={college.semester}
          terms={college.terms}
          submitLabel="Save"
          onSave={saveTerm}
        />
      </Modal>
    </AppShell>
  );
};

export default College;
