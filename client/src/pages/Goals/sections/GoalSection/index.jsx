import styles from "./GoalSection.module.css";
import { useEffect, useState } from "react";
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
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>{info.title} Goals</h1>
          <p>{info.description}</p>
        </div>

        <button className={styles.newGoal} onClick={() => setShowModal(true)}>
          + New Goal
        </button>
      </div>

      {loading ? (
        <p className={styles.loading}>LOADING GOALS...</p>
      ) : error ? (
        <p className={styles.errorText}>{error}</p>
      ) : goals.length === 0 ? (
        <div className={styles.empty}>
          <h2>No {info.title} Goals Yet</h2>

          <p>
            Create your first {info.singular.toLowerCase()}. MissionOS turns it into a
            roadmap and gives you a daily mission to move it forward.
          </p>

          <button className={styles.newGoal} onClick={() => setShowModal(true)}>
            + Create First {info.singular}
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
        title={`Create ${info.singular}`}
        onClose={() => setShowModal(false)}
        onSubmit={handleCreateGoal}
      />
    </section>
  );
};

export default GoalSection;
