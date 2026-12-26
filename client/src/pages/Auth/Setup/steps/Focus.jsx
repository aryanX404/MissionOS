import styles from "../Setup.module.css";
import SetupSteps from "../components/SetupSteps";
import CyberButton from "../../../../components/ui/CyberButton";
import { FOCUS_AREAS } from "../../../../constants/focusAreas";


const Focus = ({ nextStep, focusAreas, setFocusAreas }) => {

    // Add the area if it's not selected yet, remove it if it is.
    const toggle = (area) =>
        setFocusAreas(
            focusAreas.includes(area)
                ? focusAreas.filter((a) => a !== area)
                : [...focusAreas, area]
        );

    return (

        <div className={styles.container}>

            <div className={styles.card}>

                <SetupSteps step={3} />

                <h1>Pick your focus areas</h1>

                <p className={styles.description}>
                    Choose the areas you want MissionOS to prioritize.
                </p>

                <div className={styles.checkboxGroup}>

                    {FOCUS_AREAS.map((area) => (
                        <label key={area}>
                            <input
                                type="checkbox"
                                checked={focusAreas.includes(area)}
                                onChange={() => toggle(area)}
                            />{" "}
                            {area}
                        </label>
                    ))}

                </div>

                <CyberButton onClick={nextStep}>
                    Continue
                </CyberButton>

            </div>

        </div>

    );

};

export default Focus;
