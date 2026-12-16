import styles from "./GoalWorkspace.module.css";
import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import AppShell from "../../../layouts/AppShell";
import RoadmapSection from "./components/RoadmapSection";
import GoalModal from "../components/GoalModal";
import MissionCard from "../../../components/missions/MissionCard";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import ProgressBar from "../../../components/ui/ProgressBar";
import ui from "../../../components/ui/ui.module.css";
import { formatDate, todayKey } from "../../../utils/date";
import { getGoalById, updateGoal, deleteGoal, getRoadmap, generateRoadmap } from "../../../services/goalService";
import { getGoalMission } from "../../../services/missionService";
import { computeProgress, phaseLine, toPhases } from "../../../utils/progress";
import { statusOf } from "../../../utils/tasks";

const doneCount = (mission) => (mission?.tasks || []).filter((t) => statusOf(t) === "done").length;

// One goal: title and progress, today's tasks, and the roadmap.
// (Milestones and notes still exist in the API; their sections are hidden for now.)
const GoalWorkspace = () => {
  const { goalId } = useParams();
  const navigate = useNavigate();

  const [goal, setGoal] = useState(null);
  const [roadmap, setRoadmap] = useState([]);
  const [mission, setMission] = useState(null);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [confirmRoadmap, setConfirmRoadmap] = useState(false);
  const [generating, setGenerating] = useState(false);
  // Finished tasks from before today's, so progress moves as today's are ticked.
  const [doneBefore, setDoneBefore] = useState(0);

  useEffect(() => {
    Promise.all([getGoalById(goalId), getRoadmap(goalId, todayKey()), getGoalMission(goalId)])
      .then(([goalData, roadmapData, missionData]) => {
        setGoal(goalData);
        setRoadmap(roadmapData);
        setMission(missionData);
        setDoneBefore(Math.max(0, (goalData.tasksDone ?? doneCount(missionData)) - doneCount(missionData)));
      })
      .catch((err) => setError(err.message));
  }, [goalId]);

  const handleEdit = async (updates) => {
    setGoal(await updateGoal(goalId, updates));
    setShowEdit(false);
  };

  const handleDelete = async () => {
    try {
      await deleteGoal(goalId);
      navigate("/goals", { replace: true });
    } catch (err) {
      setError(err.message);
      setShowDelete(false);
    }
  };

  const regenerateRoadmap = async () => {
    setConfirmRoadmap(false);
    try {
      setGenerating(true);
      setError("");
      const data = await generateRoadmap(goalId, todayKey());
      const fresh = await getGoalMission(goalId);
      setGoal(data.goal);
      setRoadmap(data.roadmap);
      setMission(fresh);
      setDoneBefore(Math.max(0, (data.goal.tasksDone ?? 0) - doneCount(fresh)));
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  if (error && !goal) {
    return (
      <AppShell>
        <div className={ui.empty}>
          <p>{error}</p>
          <Link className={ui.btnGhost} to="/goals">
            Back to goals
          </Link>
        </div>
      </AppShell>
    );
  }

  if (!goal) return <AppShell />;

  const phases = toPhases(roadmap);
  const tasksDone = doneBefore + doneCount(mission);
  const progress = phases.length ? computeProgress(phases, tasksDone).progress : goal.progress;

  return (
    <AppShell>
      <section className={styles.workspace}>
        <Link className={styles.back} to="/goals">
          <ArrowLeft size={16} aria-hidden="true" /> Goals
        </Link>

        <div className={styles.titleRow}>
          <h1 className={styles.title}>{goal.title}</h1>
          <div className={styles.actions}>
            <button className={styles.iconBtn} onClick={() => setShowEdit(true)} aria-label="Edit goal" title="Edit goal">
              <Pencil size={16} />
            </button>
            <button
              className={`${styles.iconBtn} ${styles.danger}`}
              onClick={() => setShowDelete(true)}
              aria-label="Delete goal"
              title="Delete goal"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        <p className={styles.meta}>
          {goal.deadline ? `Due ${formatDate(goal.deadline)}` : "No deadline"}
          {" · "}
          <span className="num">{goal.estimatedDailyHours}h</span> a day
          {goal.status !== "active" && ` · ${goal.status}`}
        </p>

        <div className={styles.progress}>
          <ProgressBar value={progress} height={6} label="Goal progress" />
          <span className="num">{progress}%</span>
        </div>
        {phases.length > 0 && <p className={styles.phaseLine}>{phaseLine(phases, tasksDone)}</p>}

        {goal.description && <p className={styles.description}>{goal.description}</p>}

        {error && <p className={ui.error}>{error}</p>}

        <h2 className={styles.sectionTitle}>Today</h2>
        {mission ? (
          <MissionCard mission={mission} onChange={setMission} showGoal={false} />
        ) : (
          <p className={styles.note}>
            {goal.status !== "active" ? "This goal is paused." : "Today's tasks come at 06:00."}
          </p>
        )}

        <RoadmapSection
          roadmap={roadmap}
          generating={generating}
          onGenerate={() => (roadmap.length ? setConfirmRoadmap(true) : regenerateRoadmap())}
        />
      </section>

      {showEdit && (
        <GoalModal isOpen title="Edit goal" goal={goal} onClose={() => setShowEdit(false)} onSubmit={handleEdit} />
      )}

      <ConfirmModal
        isOpen={showDelete}
        title="Delete goal?"
        message={`"${goal.title}" and its roadmap and tasks will be deleted.`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />

      <ConfirmModal
        isOpen={confirmRoadmap}
        title="New roadmap?"
        message="The roadmap and today's tasks for this goal will be replaced."
        confirmText="Replace"
        onConfirm={regenerateRoadmap}
        onCancel={() => setConfirmRoadmap(false)}
      />
    </AppShell>
  );
};

export default GoalWorkspace;
