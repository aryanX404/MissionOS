import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import styles from "./HabitChips.module.css";
import useHabitToggle from "../../../hooks/useHabitToggle";

// Today's habits as chips: tap to mark done, 🔥 shows the streak.
const HabitChips = ({ habits }) => {
  const toggle = useHabitToggle();

  return (
    <section className={styles.block} aria-labelledby="today-habits">
      <div className={styles.head}>
        <h2 id="today-habits" className={styles.title}>
          Habits
        </h2>
        <Link to="/habits" className={styles.link}>
          {habits.length ? "Manage" : "+ Add a habit"}
        </Link>
      </div>

      {habits.length > 0 && (
        <ul className={styles.chips}>
          {habits.map((habit) => (
            <li key={habit._id}>
              <button
                className={habit.doneToday ? `${styles.chip} ${styles.done}` : styles.chip}
                onClick={() => toggle(habit)}
                aria-pressed={habit.doneToday}
                aria-label={`${habit.name}${habit.doneToday ? ", done today" : ""}. Streak: ${habit.streak} ${habit.streakUnit}${habit.streak === 1 ? "" : "s"}`}
              >
                <span className={styles.box} aria-hidden="true">
                  {habit.doneToday && <Check size={12} strokeWidth={3} />}
                </span>
                <span className={styles.name}>{habit.name}</span>
                {habit.streak > 0 && (
                  <span className={`num ${styles.streak}`} aria-hidden="true">
                    🔥{habit.streak}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default HabitChips;
