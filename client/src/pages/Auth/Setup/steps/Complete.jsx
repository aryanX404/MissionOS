import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "../Setup.module.css";
import CyberButton from "../../../../components/ui/CyberButton";
import { completeSetup } from "../../../../services/authService";
import { createGoal } from "../../../../services/goalService";
import { saveUser } from "../../../../utils/storage";

const Complete = ({ answers }) => {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleFinish = async () => {
    try {
      setSaving(true);
      setError("");

      // Save each goal typed in step 2 as a long-term goal.
      for (const title of answers.goals) {
        await createGoal({ title, category: "longTerm" });
      }

      const data = await completeSetup({
        name: answers.name,
        focusAreas: answers.focusAreas,
      });
      saveUser(data.user);

      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <p className={styles.badge}>INITIALIZATION COMPLETE</p>

        <h1>MissionOS is Ready</h1>

        <p className={styles.description}>
          Your personal AI operating system has been initialized successfully.
          {answers.goals.length > 0 &&
            ` ${answers.goals.length} goal${answers.goals.length > 1 ? "s" : ""} will be added to your Long Term goals.`}
        </p>

        {error && <p className={styles.description}>{error}</p>}

        <CyberButton onClick={handleFinish} disabled={saving}>
          {saving ? "Saving..." : "Enter Dashboard"}
        </CyberButton>
      </div>
    </div>
  );
};

export default Complete;
