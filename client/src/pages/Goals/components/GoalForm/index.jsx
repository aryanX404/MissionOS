import { useState } from "react";
import ui from "../../../../components/ui/ui.module.css";
import styles from "./GoalForm.module.css";
import { toInputDate } from "../../../../utils/date";

// Used for both creating and editing a goal.
const GoalForm = ({ initialGoal, onSubmit, submitLabel = "Save goal" }) => {
  const [formData, setFormData] = useState({
    title: initialGoal?.title || "",
    description: initialGoal?.description || "",
    deadline: toInputDate(initialGoal?.deadline),
    estimatedDailyHours: initialGoal?.estimatedDailyHours ?? 2,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError("Give your goal a title.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      await onSubmit({
        ...formData,
        deadline: formData.deadline || null,
        estimatedDailyHours: Number(formData.estimatedDailyHours),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={ui.form} onSubmit={handleSubmit}>
      <div className={ui.field}>
        <label className={ui.label} htmlFor="goal-title">Title</label>
        <input
          id="goal-title"
          className={ui.input}
          name="title"
          value={formData.title}
          onChange={handleChange}
          placeholder="Become a robotics engineer"
          autoFocus
        />
      </div>

      <div className={ui.field}>
        <label className={ui.label} htmlFor="goal-description">What does success look like?</label>
        <textarea
          id="goal-description"
          className={ui.input}
          rows="3"
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="A robotics job: know ROS 2 and Python, 2 robot projects"
        />
      </div>

      <div className={styles.row}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="goal-deadline">Deadline</label>
          <input
            id="goal-deadline"
            className={ui.input}
            type="date"
            name="deadline"
            value={formData.deadline}
            onChange={handleChange}
          />
        </div>

        <div className={ui.field}>
          <label className={ui.label} htmlFor="goal-hours">Hours per day</label>
          <input
            id="goal-hours"
            className={ui.input}
            type="number"
            name="estimatedDailyHours"
            min="0.5"
            max="16"
            step="0.5"
            value={formData.estimatedDailyHours}
            onChange={handleChange}
          />
        </div>
      </div>

      {error && <p className={ui.error}>{error}</p>}

      <button className={ui.btn} type="submit" disabled={saving}>
        {saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
};

export default GoalForm;
