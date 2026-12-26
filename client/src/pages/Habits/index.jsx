import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Flame, Plus } from "lucide-react";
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
import { formatDay, shortWeekday, todayKey, addDays } from "../../utils/date";

const EMPTY_FORM = { name: "", description: "", targetPerWeek: 7, timeOfDay: "any" };
const TIMES = [
  { value: "morning", label: "Morning" },
  { value: "evening", label: "Evening" },
  { value: "any", label: "Any time" },
];

const streakText = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;

// Last 30 days as a calendar (weeks Monday to Sunday), with streaks and the
// share of days done (counted from when the habit was made, and against its
// days-a-week target).
const HabitDetail = ({ habit, onToggle }) => {
  const today = todayKey();
  const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  const done = new Set(habit.completions);
  const created = habit.createdAt ? habit.createdAt.slice(0, 10) : days[0];
  const tracked = days.filter((d) => d >= created);
  const expected = Math.max(1, Math.round((tracked.length * Math.min(7, habit.targetPerWeek)) / 7));
  const doneCount = tracked.filter((d) => done.has(d)).length;
  const percent = Math.min(100, Math.round((doneCount / expected) * 100));
  // Blank cells before the first day so columns line up with weekdays.
  const offset = (new Date(`${days[0]}T12:00:00`).getDay() + 6) % 7;

  return (
    <div className={styles.detail}>
      <div className={styles.stats}>
        <div>
          <span className={`num ${styles.statValue}`}>{habit.streak}</span>
          <span className={styles.statLabel}>current {habit.streakUnit} streak</span>
        </div>
        <div>
          <span className={`num ${styles.statValue}`}>{habit.bestStreak}</span>
          <span className={styles.statLabel}>best</span>
        </div>
        <div>
          <span className={`num ${styles.statValue}`}>{percent}%</span>
          <span className={styles.statLabel}>done, last 30 days</span>
        </div>
      </div>

      <div className={styles.heatHead} aria-hidden="true">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className={styles.heatmap} role="group" aria-label={`${habit.name}, last 30 days`}>
        {Array.from({ length: offset }, (_, i) => (
          <span key={`pad-${i}`} />
        ))}
        {days.map((day) => {
          const label = formatDay(day, { weekday: "short", day: "numeric", month: "short" });
          const isDone = done.has(day);
          return (
            <button
              key={day}
              className={`${isDone ? styles.cellDone : styles.cell} ${day === today ? styles.today : ""}`}
              onClick={() => onToggle(habit, day)}
              aria-pressed={isDone}
              aria-label={`${label}: ${isDone ? "done" : "not done"}`}
              title={label}
            >
              <span aria-hidden="true">{Number(day.slice(8))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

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
  const [detailId, setDetailId] = useState(null);
  const detail = habits?.find((h) => h._id === detailId);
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
    setForm({
      name: habit.name,
      description: habit.description || "",
      targetPerWeek: habit.targetPerWeek,
      timeOfDay: habit.timeOfDay || "any",
    });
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
              <button className={styles.info} onClick={() => setDetailId(habit._id)} aria-label={`${habit.name}: details`}>
                <span className={styles.name}>{habit.name}</span>
                <span className={styles.meta}>
                  {habit.targetPerWeek >= 7 ? "Every day" : `${habit.targetPerWeek} days a week`}
                  {habit.timeOfDay && habit.timeOfDay !== "any" && ` · ${habit.timeOfDay}`}
                  {habit.description && ` · ${habit.description}`}
                </span>
              </button>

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
                        {shortWeekday(day).slice(0, 2)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.streaks}>
                <span className={habit.streak > 0 ? `num ${styles.streak}` : `num ${styles.streak} ${styles.streakOff}`} title={`Current streak: ${streakText(habit.streak, habit.streakUnit)}`}>
                  <Flame size={16} aria-hidden="true" /> {habit.streak}
                </span>
                {habit.bestStreak > 0 && (
                  <span className={`num ${styles.best}`} title={`Best streak: ${streakText(habit.bestStreak, habit.streakUnit)}`}>
                    best {habit.bestStreak}
                  </span>
                )}
              </div>

              <RowMenu
                label={`More for: ${habit.name}`}
                items={[
                  { label: "Details", onSelect: () => setDetailId(habit._id) },
                  { label: "Edit", onSelect: () => openEdit(habit) },
                  { label: "Delete", danger: true, onSelect: () => handleDelete(habit) },
                ]}
              />
            </li>
          ))}
        </ul>
      )}

      <Modal isOpen={Boolean(detail)} title={detail?.name || ""} onClose={() => setDetailId(null)} width={420}>
        {detail && <HabitDetail habit={detail} onToggle={toggle} />}
      </Modal>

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

          <fieldset className={styles.often}>
            <legend className={ui.label}>When</legend>
            <div className={styles.segment}>
              {TIMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className={form.timeOfDay === t.value ? styles.segOn : styles.seg}
                  aria-pressed={form.timeOfDay === t.value}
                  onClick={() => setForm({ ...form, timeOfDay: t.value })}
                >
                  {t.label}
                </button>
              ))}
            </div>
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
