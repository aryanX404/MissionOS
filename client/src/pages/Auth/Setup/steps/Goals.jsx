import { useState } from "react";
import { X } from "lucide-react";
import ui from "../../../../components/ui/ui.module.css";
import styles from "../Setup.module.css";
import SetupSteps from "../components/SetupSteps";
import CyberButton from "../../../../components/ui/CyberButton";

// `goals` lives in the parent (Setup) so it can be saved in the last step.
const Goals = ({ nextStep, goals, setGoals }) => {

    const [goal, setGoal] = useState("");

    const addGoal = () => {

        if (!goal.trim()) return;

        setGoals([...goals, goal.trim()]);
        setGoal("");

    };

    const removeGoal = (index) => {

        setGoals(goals.filter((_, i) => i !== index));

    };

    return (

        <div className={styles.container}>

            <div className={styles.card}>

                <SetupSteps step={2} />

                <h1>What are you working towards?</h1>

                <p className={styles.description}>
                    Add the goals you want MissionOS to help you achieve.
                    They are saved as long-term goals. You can add details later.
                </p>

                <div className={styles.goalInput}>

                    <input
                        className={styles.input}
                        placeholder="Learn ROS 2 Navigation"
                        aria-label="Goal"
                        value={goal}
                        onChange={(e) => setGoal(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addGoal()}
                    />

                    <button className={ui.btnGhost} onClick={addGoal}>
                        Add
                    </button>

                </div>

                <div className={styles.goalList}>

                    {goals.map((item, index) => (

                        <div
                            key={index}
                            className={styles.goalCard}
                        >

                            <span>{item}</span>

                            <button
                                onClick={() => removeGoal(index)}
                                className={ui.iconBtn}
                                aria-label={`Remove ${item}`}
                            >
                                <X size={16} />
                            </button>

                        </div>

                    ))}

                </div>

                <CyberButton onClick={nextStep}>
                    {goals.length ? "Continue" : "Skip for now"}
                </CyberButton>

            </div>

        </div>

    );

};

export default Goals;