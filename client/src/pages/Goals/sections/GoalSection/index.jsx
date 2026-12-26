import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import styles from "./GoalSection.module.css";
import ui from "../../../../components/ui/ui.module.css";
import PageHeader from "../../../../components/ui/PageHeader";
import { getGoals } from "../../../../services/goalService";
import useCached from "../../../../hooks/useCached";
import GoalCard from "../../components/GoalCard";

const GoalSection = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Cached: coming back to Goals shows the list at once, then refreshes it.
  const [goals, , { error }] = useCached("goals", getGoals);

  // /goals?new=1 (older "Add goal" links) goes to goal setup.
  if (searchParams.get("new") === "1") return <Navigate to="/goals/new" replace />;

  const open = () => navigate("/goals/new");

  return (
    <>
      <PageHeader title="Goals">
        {goals?.length > 0 && (
          <button className={ui.btn} onClick={open} aria-label="New goal">
            <Plus size={18} aria-hidden="true" />
            <span className={styles.btnLabel}>New goal</span>
          </button>
        )}
      </PageHeader>

      {error && <p className={ui.error}>{error}</p>}

      {goals?.length === 0 && (
        <div className={ui.empty}>
          <p>No goals yet</p>
          <button className={ui.btn} onClick={open}>
            Add goal
          </button>
        </div>
      )}

      {goals?.length > 0 && (
        <div className={styles.goalList}>
          {goals.map((goal) => (
            <GoalCard key={goal._id} goal={goal} />
          ))}
        </div>
      )}
    </>
  );
};

export default GoalSection;
