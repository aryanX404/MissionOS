import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import styles from "./GoalSection.module.css";
import ui from "../../../../components/ui/ui.module.css";
import PageHeader from "../../../../components/ui/PageHeader";
import { createGoal, getGoals } from "../../../../services/goalService";
import { todayKey } from "../../../../utils/date";
import useCached from "../../../../hooks/useCached";
import GoalModal from "../../components/GoalModal";
import GoalCard from "../../components/GoalCard";

const GoalSection = () => {
  // /goals?new=1 opens the form straight away (used by "Add goal" on Today).
  const [searchParams, setSearchParams] = useSearchParams();
  const [showModal, setShowModal] = useState(searchParams.get("new") === "1");
  // Cached: coming back to Goals shows the list at once, then refreshes it.
  const [goals, setGoals, { error }] = useCached("goals", getGoals);

  const open = () => setShowModal(true);
  const close = () => {
    setShowModal(false);
    if (searchParams.has("new")) setSearchParams({}, { replace: true });
  };

  // GoalForm shows the error if this throws.
  const handleCreateGoal = async (goal) => {
    const newGoal = await createGoal({ ...goal, day: todayKey() });
    setGoals((prev) => [newGoal, ...(prev || [])]);
    close();
  };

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

      <GoalModal isOpen={showModal} title="New goal" onClose={close} onSubmit={handleCreateGoal} />
    </>
  );
};

export default GoalSection;
