import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import Modal from "../../components/ui/Modal";
import RowMenu from "../../components/ui/RowMenu";
import ui from "../../components/ui/ui.module.css";
import styles from "./Habits.module.css";
import useCached from "../../hooks/useCached";
import useHabitToggle from "../../hooks/useHabitToggle";
import { getHabits, createHabit, updateHabit, archiveHabit, deleteHabit } from "../../services/habitService";
import {
  HABITS_KEY,
  addHabitEverywhere,
  removeHabitEverywhere,
  updateHabitEverywhere,
} from "../../utils/habitStore";
import { habitStats } from "../../utils/habits";
import { showToast } from "../../utils/toast";
import { formatDay, shortWeekday, todayKey } from "../../utils/date";

const EMPTY_FORM = { name: "", description: "", targetPerWeek: 7 };

const streakText = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;

// Habits: one row each with the last 7 days (tap a day to fill it), the
// current streak and the best one. Habits are yours: the AI reads them for
// the daily plan but never creates them.
const Habits = () => {
  const [habits, , { loading, error }] = useCached(HABITS_KEY, getHabits);
  const toggle = useHabitToggle();
  const today = todayKey();

  // /habits?new=1 opens the form straight away (from Today).
  const [searchParams, setSearchParams] = useSearchParams();
  const [showForm, setShowForm] = useState(searchParams.get("new") === "1");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (habit) => {
    setEditing(habit);
    setForm({ name: habit.name, description: habit.description || "", targetPerWeek: habit.targetPerWeek });
    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    if (searchParams.has("new")) setSearchParams({}, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const data = { ...form, name: form.name.trim(), targetPerWeek: Number(form.targetPerWeek) };

    try {
      setSaving(true);
      if (editing) {
        const saved = habitStats(await updateHabit(editing._id, data));
        updateHabitEverywhere(editing._id, () => saved);
      } else {
        addHabitEverywhere(habitStats(await createHabit(data)));
      }
      closeForm();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Hidden at once (archived on the server); deleted for good when the
  // toast goes away without Undo.
  const handleDelete = async (habit) => {
    removeHabitEverywhere(habit._id);
    try {
      await archiveHabit(habit._id);
    } catch (err) {
      addHabitEverywhere(habit);
      showToast(`Couldn't delete "${habit.name}". ${err.message}`);
      return;
    }

    showToast(`Deleted "${habit.name}"`, {
      action: {
        label: "Undo",
        onClick: () => {
          addHabitEverywhere(habit);
          archiveHabit(habit._id, false).catch((err) => showToast(`Couldn't bring it back. ${err.message}`));
        },
      },
      onExpire: () => deleteHabit(habit._id).catch(() => {}),
    });
  };

  return (
    <AppShell>
      <PageHeader title="Habits">
        {habits?.length > 0 && (
          <button className={ui.btn} onClick={openCreate} aria-label="New habit">
            <Plus size={18} aria-hidden="true" />
            <span className={styles.btnLabel}>New habit</span>
          </button>
        )}
      </PageHeader>

      {error && <p className={ui.error}>{error}</p>}

      {loading && (
        <div className={styles.list} aria-busy="true" aria-label="Loading habits">
          {[0, 1].map((i) => (
            <div key={i} className={styles.row}>
              <span className={ui.skeleton} style={{ width: 160, height: 16 }} />
              <span className={ui.skeleton} style={{ width: 200, height: 24 }} />
            </div>
          ))}
        </div>
      )}

      {habits?.length === 0 && (
        <div className={ui.empty}>
          <p>No habits yet. Start with something tiny, like “Read 10 pages”.</p>
          <button className={ui.btn} onClick={openCreate}>
            Add habit
          </button>
        </div>
      )}

      {habits?.length > 0 && (
        <ul className={styles.list}>
          {habits.map((habit) => (
            <li key={habit._id} className={styles.row}>
              <div className={styles.info}>
                <span className={styles.name}>{habit.name}</span>
                <span className={styles.meta}>
                  {habit.targetPerWeek >= 7 ? "Every day" : `${habit.targetPerWeek} days a week`}
                  {habit.description && ` · ${habit.description}`}
                </span>
              </div>

              <div className={styles.week} role="group" aria-label={`${habit.name}, last 7 days`}>
                {habit.week.map(({ day, done }) => {
                  const label = formatDay(day, { weekday: "long", day: "numeric", month: "short" });
                  return (
                    <button
                      key={day}
                      className={`${done ? styles.dotDone : styles.dot} ${day === today ? styles.today : ""}`}
                      onClick={() => toggle(habit, day)}
                      aria-pressed={done}
                      aria-label={`${label}${day === today ? " (today)" : ""}: ${done ? "done" : "not done"}`}
                      title={label}
                    >
                      <span className={styles.dotDay} aria-hidden="true">
                        {shortWeekday(day).slice(0, 1)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.streaks}>
                <span className={`num ${styles.streak}`} title={`Current streak: ${streakText(habit.streak, habit.streakUnit)}`}>
                  🔥 {habit.streak}
                </span>
                <span className={`num ${styles.best}`} title={`Best streak: ${streakText(habit.bestStreak, habit.streakUnit)}`}>
                  best {habit.bestStreak}
                </span>
              </div>

              <RowMenu
                label={`More for: ${habit.name}`}
                items={[
                  { label: "Edit", onSelect: () => openEdit(habit) },
                  { label: "Delete", danger: true, onSelect: () => handleDelete(habit) },
                ]}
              />
            </li>
          ))}
        </ul>
      )}

      <Modal isOpen={showForm} title={editing ? "Edit habit" : "New habit"} onClose={closeForm} width={460}>
        <form className={ui.form} onSubmit={handleSubmit}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="habit-name">
              Name
            </label>
            <input
              id="habit-name"
              className={ui.input}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Read 10 pages"
              maxLength={80}
              autoFocus
            />
          </div>

          <fieldset className={styles.often}>
            <legend className={ui.label}>How often</legend>
            <div className={styles.segment}>
              <button
                type="button"
                className={form.targetPerWeek >= 7 ? styles.segOn : styles.seg}
                aria-pressed={form.targetPerWeek >= 7}
                onClick={() => setForm({ ...form, targetPerWeek: 7 })}
              >
                Every day
              </button>
              <button
                type="button"
                className={form.targetPerWeek < 7 ? styles.segOn : styles.seg}
                aria-pressed={form.targetPerWeek < 7}
                onClick={() => setForm({ ...form, targetPerWeek: form.targetPerWeek < 7 ? form.targetPerWeek : 3 })}
              >
                Some days
              </button>
            </div>
            {form.targetPerWeek < 7 && (
              <label className={styles.perWeek}>
                <select
                  className={ui.input}
                  value={form.targetPerWeek}
                  onChange={(e) => setForm({ ...form, targetPerWeek: Number(e.target.value) })}
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                days a week
              </label>
            )}
          </fieldset>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="habit-description">
              Note <span className={styles.optional}>(optional)</span>
            </label>
            <input
              id="habit-description"
              className={ui.input}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="After dinner, before phone"
              maxLength={200}
            />
          </div>

          {formError && <p className={ui.error}>{formError}</p>}

          <button className={ui.btn} type="submit" disabled={!form.name.trim() || saving}>
            {editing ? "Save" : "Add habit"}
          </button>
        </form>
      </Modal>
    </AppShell>
  );
};

export default Habits;
