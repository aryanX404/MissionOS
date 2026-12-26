import { useCallback, useState } from "react";
import ui from "../../../components/ui/ui.module.css";
import styles from "./GoalSetup.module.css";
import QuestionList from "./QuestionList";
import QuestionsLoading from "./QuestionsLoading";
import { answersOf, fromSaved } from "./questionAnswers";
import { levelKey, useQuestions } from "./useQuestions";
import { getLevelQuestions, saveLevel } from "../../../services/goalService";
import { todayKey } from "../../../utils/date";

// Shown until the AI's own wording for this goal arrives.
const HEADING = "Where are you right now?";

// Step 2: what the user can already do. The next questions build on it.
const StepLevel = ({ goal, onDone, onBack }) => {
  const fetchQuestions = useCallback(() => getLevelQuestions(goal._id, todayKey()), [goal._id]);
  const { data, error, retry } = useQuestions(levelKey(goal._id), fetchQuestions);
  if (!data) {
    return (
      <QuestionsLoading heading={HEADING} thinking="Reading about your goal…" error={error} onRetry={retry} onBack={onBack} />
    );
  }
  return <LevelForm goal={goal} intake={data} onDone={onDone} onBack={onBack} />;
};

const LevelForm = ({ goal, intake, onDone, onBack }) => {
  const { questions } = intake;
  const [values, setValues] = useState(() => fromSaved(questions, goal.levelAnswers));
  // Anything after the answered questions is the "Anything else?" text.
  const [other, setOther] = useState(() =>
    (goal.startingLevel || "").split(" · ").slice((goal.levelAnswers || []).length).join(" · "),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = questions.every((q) => answersOf(values[q.question]).length);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      onDone(
        await saveLevel(goal._id, {
          answers: questions.map((q) => ({ question: q.question, answers: answersOf(values[q.question]) })),
          other,
        }),
      );
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className={styles.step}>
      <h1 className={styles.heading}>{intake.heading || HEADING}</h1>
      <p className={styles.lead}>{intake.lead || "Be honest. Your plan starts from here."}</p>

      <QuestionList questions={questions} values={values} onChange={setValues} />

      <label className={styles.field}>
        <span className={styles.label}>
          Anything else? <span className={styles.optional}>(optional)</span>
        </span>
        <input
          className={ui.input}
          value={other}
          onChange={(e) => setOther(e.target.value)}
          maxLength={200}
          placeholder={intake.example ? `e.g. ${intake.example}` : "Anything that helps you or holds you back"}
        />
      </label>

      {error && <p className={ui.error}>{error}</p>}
      <div className={styles.actions}>
        <button className={ui.btnGhost} onClick={onBack}>
          Back
        </button>
        <button className={ui.btn} onClick={submit} disabled={!ready || busy}>
          {busy ? "Saving…" : "Next"}
        </button>
      </div>
    </div>
  );
};

export default StepLevel;
