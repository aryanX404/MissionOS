import { useEffect, useState } from "react";
import { Check, Flame, Pencil, Plus, Trash2 } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import Modal from "../../components/ui/Modal";
import ConfirmModal from "../../components/ui/ConfirmModal";
import ProgressBar from "../../components/ui/ProgressBar";
import ui from "../../components/ui/ui.module.css";
import styles from "./Habits.module.css";
import {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  toggleHabit,
} from "../../services/habitService";
import { XP_PER_HABIT } from "../../constants/xp";
import { shortWeekday, formatDay } from "../../utils/date";

const EMPTY_FORM = { name: "", description: "", targetPerWeek: 7 };

const Habits = () => {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal state: `editing` is the habit being edited, or null when creating.
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    getHabits()
      .then(setHabits)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // Replace one habit in the list with its updated version.
  const replaceHabit = (updated) =>
    setHabits((prev) => prev.map((h) => (h._id === updated._id ? updated : h)));

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (habit) => {
    setEditing(habit);
    setForm({ name: habit.name, description: habit.description, targetPerWeek: habit.targetPerWeek });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    try {
      const data = { ...form, targetPerWeek: Number(form.targetPerWeek) };
      if (editing) {
        replaceHabit(await updateHabit(editing._id, data));
      } else {
        const created = await createHabit(data);
        setHabits((prev) => [...prev, created]);
      }
      setShowForm(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggle = async (habit, day) => {
    try {
      replaceHabit(await toggleHabit(habit._id, day));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteHabit(toDelete._id);
      setHabits((prev) => prev.filter((h) => h._id !== toDelete._id));
    } catch (err) {
      setError(err.message);
    }
    setToDelete(null);
  };

  const doneToday = habits.filter((h) => h.doneToday).length;
  const bestStreak = Math.max(0, ...habits.map((h) => h.streak));

  return (
    <AppShell>
      <PageHeader
        title="Habits"
        subtitle="Tick a habit to keep its streak alive. Missed one? You can tick any of the last seven days."
      >
        <button className={ui.btn} onClick={openCreate}>
          <Plus size={16} /> New habit
        </button>
      </PageHeader>

      {error && <p className={ui.error}>{error}</p>}

      <div className={`${ui.stats} ${styles.stats}`}>
        <div className={ui.stat}>
          <span className={ui.statValue}>
            {doneToday}/{habits.length}
          </span>
          <span className={ui.statLabel}>Done today</span>
        </div>
        <div className={ui.stat}>
          <span className={`${ui.statValue} ${ui.streak}`}>
              <Flame size={20} /> {bestStreak}
            </span>
          <span className={ui.statLabel}>Best current streak</span>
        </div>
        <div className={ui.stat}>
          <span className={ui.statValue}>{doneToday * XP_PER_HABIT}</span>
          <span className={ui.statLabel}>XP from habits today</span>
        </div>
      </div>

      {loading ? (
        <p className={ui.loading}>Loading habits...</p>
      ) : habits.length === 0 ? (
        <div className={`${ui.card} ${ui.empty}`}>
          <p>No habits yet. Start with something tiny, like “Read 10 pages” or “Drink 2L of water”.</p>
          <button className={ui.btn} onClick={openCreate}>
            Create habit
          </button>
        </div>
      ) : (
        <div className={ui.grid2}>
          {habits.map((habit) => (
            <div key={habit._id} className={`${ui.card} ${styles.habit}`}>
              <div className={ui.spread}>
                <div className={ui.row}>
                  <button
                    className={`${habit.doneToday ? ui.checked : ui.check} ${styles.bigCheck}`}
                    onClick={() => handleToggle(habit)}
                    aria-label={`${habit.name}: toggle today`}
                  >
                    {habit.doneToday && <Check size={18} strokeWidth={3} />}
                  </button>
                  <div>
                    <h3>{habit.name}</h3>
                    {habit.description && <p className={ui.muted}>{habit.description}</p>}
                  </div>
                </div>

                <div className={ui.row}>
                  <button className={ui.iconBtn} onClick={() => openEdit(habit)} aria-label="Edit">
                    <Pencil size={14} />
                  </button>
                  <button className={ui.iconBtn} onClick={() => setToDelete(habit)} aria-label="Delete">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Last 7 days, clickable */}
              <div className={styles.week}>
                {habit.week.map(({ day, done }) => (
                  <button
                    key={day}
                    className={done ? styles.dayDone : styles.day}
                    onClick={() => handleToggle(habit, day)}
                    aria-pressed={done}
                    title={formatDay(day, { weekday: "long", day: "numeric", month: "short" })}
                  >
                    <span>{shortWeekday(day)}</span>
                  </button>
                ))}
              </div>

              <div className={ui.stack} style={{ gap: 8 }}>
                <div className={ui.spread}>
                  <span className={ui.muted}>
                    {habit.doneThisWeek} of {habit.targetPerWeek} this week
                  </span>
                  <span className={`${ui.muted} ${ui.streak}`}>
                    <Flame size={14} data-off={habit.streak === 0} /> {habit.streak} now, best {habit.bestStreak}
                  </span>
                </div>
                <ProgressBar value={(habit.doneThisWeek / habit.targetPerWeek) * 100} height={6} />
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={showForm} title={editing ? "Edit habit" : "New habit"} onClose={() => setShowForm(false)}>
        <form className={ui.form} onSubmit={handleSubmit}>
          <div className={ui.field}>
            <label className={ui.label}>Name *</label>
            <input
              className={ui.input}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Read 10 pages"
              autoFocus
            />
          </div>

          <div className={ui.field}>
            <label className={ui.label}>Description</label>
            <input
              className={ui.input}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Why this habit matters"
            />
          </div>

          <div className={ui.field}>
            <label className={ui.label}>Target: {form.targetPerWeek} days per week</label>
            <input
              type="range"
              min="1"
              max="7"
              value={form.targetPerWeek}
              onChange={(e) => setForm({ ...form, targetPerWeek: e.target.value })}
              className={styles.range}
            />
          </div>

          <button className={ui.btn} type="submit" disabled={!form.name.trim()}>
            {editing ? "Save changes" : "Create habit"}
          </button>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(toDelete)}
        title="Delete habit?"
        message={`Delete "${toDelete?.name}" and its whole history?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </AppShell>
  );
};

export default Habits;
