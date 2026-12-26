import styles from "../Setup.module.css";
import CyberButton from "../../../../components/ui/CyberButton";

const Name = ({ nextStep, name, setName }) => {

    const handleSubmit = (e) => {
        e.preventDefault();
        if (name.trim()) nextStep();
    };

    return (

        <div className={styles.container}>

            <form className={styles.card} onSubmit={handleSubmit}>

                <p className={styles.badge}>
                    STEP 1 OF 4
                </p>

                <h1>What should MissionOS call you?</h1>

                <input
                    className={styles.input}
                    placeholder="Enter your name"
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
