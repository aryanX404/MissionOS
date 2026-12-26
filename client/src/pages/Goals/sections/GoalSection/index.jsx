import styles from "./GoalSection.module.css";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import PageHeader from "../../../../components/ui/PageHeader";
import ui from "../../../../components/ui/ui.module.css";
import { createGoal, getGoals } from "../../../../services/goalService";
import { getCategory } from "../../../../constants/goals";
import GoalModal from "../../components/GoalModal";
import GoalCard from "../../components/GoalCard";

// One section works for every category (long term, career, health...).
// The category only changes the text and which goals are loaded.
const GoalSection = ({ category }) => {
  const info = getCategory(category);

  const [showModal, setShowModal] = useState(false);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // `ignore` prevents an old request from overwriting a newer one
    // when the user switches tabs quickly.
    let ignore = false;

    const fetchGoals = async () => {
      setLoading(true);
      try {
        const data = await getGoals(category);
        if (!ignore) setGoals(data);
      } catch (err) {
        if (!ignore) setError(err.message);
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    fetchGoals();
    return () => {
      ignore = true;
    };
  }, [category]);

  // GoalForm shows the error if this throws.
  const handleCreateGoal = async (goal) => {
    const newGoal = await createGoal({ ...goal, category });
    setGoals((prev) => [newGoal, ...prev]);
    setShowModal(false);
  };

  return (
    <section>
      <PageHeader title={`${info.title} goals`} subtitle={info.description}>
        <button className={ui.btn} onClick={() => setShowModal(true)}>
          <Plus size={16} /> New goal
        </button>
      </PageHeader>

      {loading ? (
        <p className={ui.loading}>Loading goals...</p>
      ) : error ? (
        <p className={ui.error}>{error}</p>
      ) : goals.length === 0 ? (
        <div className={styles.empty}>
          <h2>No {info.title.toLowerCase()} goals yet</h2>

          <p>
            Create your first {info.singular.toLowerCase()}. MissionOS turns it into a
            roadmap and gives you a daily mission to move it forward.
          </p>

          <button className={ui.btn} onClick={() => setShowModal(true)}>
            Create {info.singular.toLowerCase()}
          </button>
        </div>
      ) : (
        <div className={styles.goalList}>
          {goals.map((goal) => (
            <GoalCard key={goal._id} goal={goal} />
          ))}
        </div>
      )}

      <GoalModal
        isOpen={showModal}
        title={`Create ${info.singular.toLowerCase()}`}
        onClose={() => setShowModal(false)}
        onSubmit={handleCreateGoal}
      />
    </section>
  );
};

export default GoalSection;
