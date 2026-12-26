import styles from "./GoalWorkspace.module.css";
import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Pencil, Trash2 } from "lucide-react";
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
import { todayKey } from "../../../utils/date";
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

  const [goal, setGoal] = useState(null);
  const [roadmap, setRoadmap] = useState([]);
  const [mission, setMission] = useState(null);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showRegenerate, setShowRegenerate] = useState(false);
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
    setShowRegenerate(false);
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
            Back to goals
          </button>
        </div>
      </AppShell>
    );
  }

  if (!goal) {
    return (
      <AppShell>
        <p className={ui.loading}>Loading goal...</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <section className={styles.workspace}>
        <Link className={styles.back} to={`/goals?tab=${goal.category}`}>
          <ChevronLeft size={16} /> {getCategory(goal.category).title} goals
        </Link>

        {error && <p className={ui.error}>{error}</p>}

        <GoalOverview goal={goal}>
          <button className={ui.btnGhost} onClick={() => setShowEdit(true)}>
            <Pencil size={15} /> Edit
          </button>
          <button className={ui.btnDanger} onClick={() => setShowDelete(true)}>
            <Trash2 size={15} /> Delete
          </button>
        </GoalOverview>

        <div className={styles.columns}>
          <div className={ui.stack}>
            <section className={ui.card}>
              <h2 className={ui.cardTitle}>Today's mission</h2>

              {mission ? (
                <MissionCard mission={mission} onChange={setMission} showGoal={false} />
              ) : (
                <p className={ui.secondary}>
                  {goal.status !== "active"
                    ? "This goal isn't active, so it has no daily mission."
                    : "Generate a roadmap to get daily missions for this goal."}
                </p>
              )}
            </section>

            <RoadmapSection
              roadmap={roadmap}
              generating={generating}
              onGenerate={() => (roadmap.length ? setShowRegenerate(true) : handleGenerate())}
              aiProvider={aiStatus?.provider}
            />
          </div>

          <div className={ui.stack}>
            <MilestoneSection goal={goal} onGoalChange={setGoal} />
            <NotesSection goal={goal} onGoalChange={setGoal} />
          </div>
        </div>
      </section>

      {/* Key forces a fresh form each time the modal opens */}
      {showEdit && (
        <GoalModal
          isOpen
          title="Edit goal"
          goal={goal}
          onClose={() => setShowEdit(false)}
          onSubmit={handleEdit}
        />
      )}

      <ConfirmModal
        isOpen={showDelete}
        title="Delete goal?"
        message={`Delete "${goal.title}" with its roadmap, missions, milestones and notes? This can't be undone.`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />

      <ConfirmModal
        isOpen={showRegenerate}
        title="Replace roadmap?"
        message="This replaces the current roadmap and today's mission with new ones."
        confirmText="Replace roadmap"
        onConfirm={handleGenerate}
        onCancel={() => setShowRegenerate(false)}
      />
    </AppShell>
  );
};

export default GoalWorkspace;
