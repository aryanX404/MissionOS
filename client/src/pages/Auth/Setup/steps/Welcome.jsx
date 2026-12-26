import styles from "../Setup.module.css";
import CyberButton from "../../../../components/ui/CyberButton";

const Welcome = ({ nextStep }) => {

    return (

        <div className={styles.container}>

            <div className={styles.card}>

                <h1>Welcome to MissionOS</h1>

                <p className={styles.description}>
                    Four short steps: your name, your goals, your focus areas, and you're in.
                </p>

                <CyberButton onClick={nextStep}>
                    Start setup
                </CyberButton>

            </div>

        </div>

    );

}

export default Welcome;