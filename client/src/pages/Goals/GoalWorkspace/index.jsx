import styles from "./GoalWorkspace.module.css";
import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AppShell from "../../../layouts/AppShell";
import GoalOverview from "./components/GoalOverview";
import MilestoneSection from "./components/MilestoneSection";
import NotesSection from "./components/NotesSection";
import RoadmapSection from "./components/RoadmapSection";
import GoalModal from "../components/GoalModal";
import MissionCard from "../../../components/missions/MissionCard";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import ui from "../../../components/ui/ui.module.css";
import useAIStatus from "../../../hooks/useAIStatus";
import { getCategory } from "../../../constants/goals";
import { formatDate, todayKey } from "../../../utils/date";
import {
  getGoalById,
  updateGoal,
  deleteGoal,
  getRoadmap,
  generateRoadmap,
} from "../../../services/goalService";
import { getGoalMission } from "../../../services/missionService";

const GoalWorkspace = () => {
  const { goalId } = useParams();
  const navigate = useNavigate();
  const aiStatus = useAIStatus();
  const milestoneInput = useRef(null);

  const [goal, setGoal] = useState(null);
  const [roadmap, setRoadmap] = useState([]);
  const [mission, setMission] = useState(null);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        // Run the three requests at the same time.
        const [goalData, roadmapData, missionData] = await Promise.all([
          getGoalById(goalId),
          getRoadmap(goalId, todayKey()),
          getGoalMission(goalId),
        ]);
        setGoal(goalData);
        setRoadmap(roadmapData);
        setMission(missionData);
      } catch (err) {
        setError(err.message);
      }
    };

    fetchAll();
  }, [goalId]);

  const handleEdit = async (updates) => {
    const updated = await updateGoal(goalId, updates);
    setGoal(updated);
    setShowEdit(false);
  };

  const handleDelete = async () => {
    try {
      await deleteGoal(goalId);
      navigate(`/goals?tab=${goal.category}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setShowDelete(false);
    }
  };

  const handleGenerate = async () => {
    if (roadmap.length && !window.confirm("Replace the current roadmap and today's mission?")) return;

    try {
      setGenerating(true);
      setError("");
      const data = await generateRoadmap(goalId, todayKey());
      setGoal(data.goal);
      setRoadmap(data.roadmap);
      setMission(await getGoalMission(goalId));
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
          <button className={ui.btnGhost} onClick={() => navigate("/goals")}>
            ← Back to Goals
          </button>
        </div>
      </AppShell>
    );
  }

  if (!goal) {
    return (
      <AppShell>
        <p className={ui.loading}>LOADING GOAL...</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <section className={styles.workspace}>
        <div className={styles.header}>
          <button className={styles.back} onClick={() => navigate(`/goals?tab=${goal.category}`)}>
            ← {getCategory(goal.category).title} Goals
          </button>

          <div className={styles.actions}>
            <button className={styles.edit} onClick={() => setShowEdit(true)}>
              Edit Goal
            </button>
            <button className={styles.delete} onClick={() => setShowDelete(true)}>
              Delete
            </button>
          </div>
        </div>

        {error && <p className={ui.error}>{error}</p>}

        <div className={styles.topGrid}>
          <GoalOverview goal={goal} />

          <div className={styles.infoCard}>
            <h3>Goal Information</h3>

            <div className={styles.infoItem}>
              <span>Deadline</span>
              <p>{formatDate(goal.deadline)}</p>
            </div>

            <div className={styles.infoItem}>
              <span>Status</span>
              <p className={styles.capitalize}>{goal.status}</p>
            </div>

            <div className={styles.infoItem}>
              <span>Daily Time</span>
              <p>{goal.estimatedDailyHours} h / day</p>
            </div>

            <div className={styles.infoItem}>
              <span>Created</span>
              <p>{formatDate(goal.createdAt)}</p>
            </div>
          </div>
        </div>

        <div className={styles.middleGrid}>
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2>Today's Mission</h2>
            </div>

            {mission ? (
              <MissionCard mission={mission} onChange={setMission} showGoal={false} />
            ) : (
              <p className={styles.empty}>
                {goal.status !== "active"
                  ? "This goal isn't active, so it has no daily mission."
                  : "Generate a roadmap to get daily missions for this goal."}
              </p>
            )}
          </div>

          <div className={styles.infoCard}>
            <h3>Quick Actions</h3>

            <button className={styles.actionButton} onClick={() => setShowEdit(true)}>
              Edit Goal
            </button>

            <button className={styles.actionButton} onClick={handleGenerate} disabled={generating}>
              {roadmap.length ? "Regenerate Roadmap" : "Generate Roadmap"}
            </button>

            <button className={styles.actionButton} onClick={() => milestoneInput.current?.focus()}>
              + Add Milestone
            </button>

            <button className={`${styles.actionButton} ${styles.danger}`} onClick={() => setShowDelete(true)}>
              Delete Goal
            </button>
          </div>
        </div>

        <div className={styles.middleGrid}>
          <RoadmapSection
            roadmap={roadmap}
            generating={generating}
            onGenerate={handleGenerate}
            aiProvider={aiStatus?.provider}
          />

          <MilestoneSection goal={goal} onGoalChange={setGoal} inputRef={milestoneInput} />
        </div>

        <NotesSection goal={goal} onGoalChange={setGoal} />
      </section>

      {/* Key forces a fresh form each time the modal opens */}
      {showEdit && (
        <GoalModal
          isOpen
          title="Edit Goal"
          goal={goal}
          onClose={() => setShowEdit(false)}
          onSubmit={handleEdit}
        />
      )}

      <ConfirmModal
        isOpen={showDelete}
        title="Delete Goal"
        message={`Delete "${goal.title}" with its roadmap, missions, milestones and notes? This can't be undone.`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </AppShell>
  );
};

export default GoalWorkspace;
