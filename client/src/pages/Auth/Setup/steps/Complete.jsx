import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ui from "../../../../components/ui/ui.module.css";
import styles from "../Setup.module.css";
import SetupSteps from "../components/SetupSteps";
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
        <SetupSteps step={4} />

        <h1>You're ready</h1>

        <p className={styles.description}>
          Open a goal and generate its roadmap to get your first daily mission.
          {answers.goals.length > 0 &&
            ` ${answers.goals.length} goal${answers.goals.length > 1 ? "s" : ""} will be added to your long-term goals.`}
        </p>

        {error && <p className={ui.error}>{error}</p>}

        <CyberButton onClick={handleFinish} disabled={saving}>
          {saving ? "Saving..." : "Open dashboard"}
        </CyberButton>
      </div>
    </div>
  );
};

export default Complete;
