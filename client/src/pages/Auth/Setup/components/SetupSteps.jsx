import styles from "../Setup.module.css";
import SegmentBar from "../../../../components/ui/SegmentBar";

const TOTAL = 4;

// "Step 2 of 4" with one segment per step.
const SetupSteps = ({ step }) => (
  <div className={styles.steps}>
    <p>
      Step {step} of {TOTAL}
    </p>
    <SegmentBar items={Array.from({ length: TOTAL }, (_, i) => i < step)} label="Setup" />
  </div>
);

export default SetupSteps;
