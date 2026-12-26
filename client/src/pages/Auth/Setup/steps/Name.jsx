import styles from "../Setup.module.css";
import SetupSteps from "../components/SetupSteps";
import CyberButton from "../../../../components/ui/CyberButton";

const Name = ({ nextStep, name, setName }) => {

    const handleSubmit = (e) => {
        e.preventDefault();
        if (name.trim()) nextStep();
    };

    return (

        <div className={styles.container}>

            <form className={styles.card} onSubmit={handleSubmit}>

                <SetupSteps step={1} />

                <h1>What should MissionOS call you?</h1>

                <input
                    className={styles.input}
                    placeholder="Your name"
                    aria-label="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoFocus
                />

                <CyberButton type="submit" disabled={!name.trim()}>
                    Continue
                </CyberButton>

            </form>

        </div>

    );

}

export default Name;
