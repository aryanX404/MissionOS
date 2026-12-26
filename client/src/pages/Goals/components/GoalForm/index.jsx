import { useState } from "react";
import styles from "./GoalForm.module.css";
import ui from "../../../../components/ui/ui.module.css";
import { GOAL_STATUSES } from "../../../../constants/goals";
import { toInputDate } from "../../../../utils/date";

// Used for both creating and editing a goal.
// `initialGoal` is undefined when creating.
const GoalForm = ({ initialGoal, onSubmit, submitLabel = "Save goal" }) => {
  const isEditing = Boolean(initialGoal);
  const hasMilestones = initialGoal?.milestones?.length > 0;

  const [formData, setFormData] = useState({
    title: initialGoal?.title || "",
    description: initialGoal?.description || "",
    priority: initialGoal?.priority || "Medium",
    deadline: toInputDate(initialGoal?.deadline),
    estimatedDailyHours: initialGoal?.estimatedDailyHours ?? 2,
    status: initialGoal?.status || "active",
    progress: initialGoal?.progress ?? 0,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      setError("Please give your goal a title.");
      return;
    }

    const goal = {
      ...formData,
      deadline: formData.deadline || null,
      estimatedDailyHours: Number(formData.estimatedDailyHours),
      progress: Number(formData.progress),
    };

    // Progress is calculated from milestones when there are any.
    if (!isEditing || hasMilestones) delete goal.progress;
    if (!isEditing) delete goal.status;

    try {
      setSaving(true);
      setError("");
      await onSubmit(goal);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={ui.form} onSubmit={handleSubmit}>
      <div className={ui.field}>
        <label className={ui.label} htmlFor="goal-title">Title *</label>

        <input
          type="text"
          id="goal-title"
          className={ui.input}
          name="title"
          value={formData.title}
          onChange={handleChange}
          placeholder="Become a Robotics Engineer"
          autoFocus
        />
      </div>

      <div className={ui.field}>
        <label className={ui.label} htmlFor="goal-description">Description</label>

        <textarea
          rows="3"
          id="goal-description"
          className={ui.input}
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="What does success look like? The planner uses this to build your roadmap."
        />
      </div>

      <div className={styles.row}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="goal-priority">Priority</label>

          <select
            id="goal-priority"
            className={ui.input}
            name="priority"
            value={formData.priority}
            onChange={handleChange}
          >
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
        </div>

        <div className={ui.field}>
          <label className={ui.label} htmlFor="goal-deadline">Deadline</label>

          <input
            type="date"
            id="goal-deadline"
            className={ui.input}
            name="deadline"
            value={formData.deadline}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className={styles.row}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="goal-estimatedDailyHours">Hours per day</label>

          <input
            type="number"
            id="goal-estimatedDailyHours"
            className={ui.input}
            name="estimatedDailyHours"
            min="0.5"
            max="16"
            step="0.5"
            value={formData.estimatedDailyHours}
            onChange={handleChange}
          />
        </div>

        {isEditing && (
          <div className={ui.field}>
            <label className={ui.label} htmlFor="goal-status">Status</label>

            <select
            id="goal-status"
            className={ui.input}
            name="status"
            value={formData.status}
            onChange={handleChange}
          >
              {GOAL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status[0].toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {isEditing && (
        <div className={ui.field}>
          <label className={ui.label} htmlFor="goal-progress">
            Progress: {formData.progress}%
            {hasMilestones && " (calculated from milestones)"}
          </label>

          <input
            type="range"
            id="goal-progress"
            name="progress"
            min="0"
            max="100"
            value={formData.progress}
            onChange={handleChange}
            disabled={hasMilestones}
            className={styles.range}
          />
        </div>
      )}

      {error && <p className={ui.error}>{error}</p>}

      <div className={styles.actions}>
        <button className={ui.btn} type="submit" disabled={saving}>
          {saving ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
};

export default GoalForm;
