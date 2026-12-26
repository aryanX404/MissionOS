import styles from "../Setup.module.css";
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

                <p className={styles.badge}>
                    STEP 3 OF 4
                </p>

                <h1>Select Your Focus Areas</h1>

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
                    Finish Setup
                </CyberButton>

            </div>

        </div>

    );

};

export default Focus;
