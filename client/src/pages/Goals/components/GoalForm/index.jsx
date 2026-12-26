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
    startingLevel: initialGoal?.startingLevel || "",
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
          placeholder="Build a ROS 2 robot that navigates in Gazebo"
          aria-describedby="goal-title-hint"
          autoFocus
        />
        <p id="goal-title-hint" className={styles.hint}>
          Name an outcome you can check, e.g. &ldquo;Build a ROS 2 robot that navigates in Gazebo, on GitHub&rdquo;,
          rather than &ldquo;Learn robotics&rdquo;.
        </p>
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

      <div className={ui.field}>
        <label className={ui.label} htmlFor="goal-start">
          What do you already know or have done? <span className={styles.optional}>(optional)</span>
        </label>
        <textarea
          id="goal-start"
          className={ui.input}
          rows="2"
          name="startingLevel"
          maxLength={600}
          value={formData.startingLevel}
          onChange={handleChange}
          placeholder="ROS 2 Humble installed, basic Python, did the turtlesim tutorial"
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
            min="0.25"
            max="16"
            step="0.25"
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
