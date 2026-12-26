import Chips from "../../../components/ui/Chips";
import ui from "../../../components/ui/ui.module.css";
import styles from "./GoalSetup.module.css";
import { OTHER } from "./questionAnswers";

// Multiple-choice questions, each with room for the user's own words.
const QuestionList = ({ questions, values, onChange, placeholder = "In your own words" }) =>
  questions.map((q) => {
    const entry = values[q.question] || { picked: [], custom: "" };
    const set = (changes) => onChange({ ...values, [q.question]: { ...entry, ...changes } });
    return (
      <fieldset key={q.question} className={styles.question}>
        <legend className={styles.label}>
          {q.question}
          {q.multi && <span className={styles.optional}> (pick any)</span>}
        </legend>
        <Chips
          label={q.question}
          options={[...q.options.filter((o) => o !== OTHER), OTHER]}
          multi={q.multi}
          value={entry.picked}
          onChange={(picked) => set({ picked })}
        />
        {entry.picked.includes(OTHER) && (
          <input
            className={ui.input}
            value={entry.custom}
            onChange={(e) => set({ custom: e.target.value })}
            maxLength={120}
            placeholder={placeholder}
            aria-label={`Your own answer: ${q.question}`}
            autoFocus
          />
        )}
      </fieldset>
    );
  });

export default QuestionList;
