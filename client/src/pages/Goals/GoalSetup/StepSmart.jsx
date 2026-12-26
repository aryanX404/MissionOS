import { useCallback, useState } from "react";
import ui from "../../../components/ui/ui.module.css";
import styles from "./GoalSetup.module.css";
import QuestionList from "./QuestionList";
import QuestionsLoading from "./QuestionsLoading";
import { answersOf, fromSaved } from "./questionAnswers";
import { smartKey, useQuestions } from "./useQuestions";
import { getSmartQuestions, saveSmart } from "../../../services/goalService";
import { todayKey } from "../../../utils/date";

// Shown until the AI's own wording for this goal arrives.
const HEADING = "What exactly do you want?";
const DONE = "Done looks like…";

// Step 3: specific, measurable and relevant, asked on top of the level.
const StepSmart = ({ goal, onDone, onBack }) => {
  const fetchQuestions = useCallback(() => getSmartQuestions(goal._id, todayKey()), [goal._id]);
  const { data, error, retry } = useQuestions(smartKey(goal._id), fetchQuestions);
  if (!data) {
    return (
      <QuestionsLoading
        heading={HEADING}
        thinking="Working out the right questions for your level…"
        error={error}
        onRetry={retry}
        onBack={onBack}
      />
    );
  }
  return <SmartForm goal={goal} intake={data} onDone={onDone} onBack={onBack} />;
};

const SmartForm = ({ goal, intake, onDone, onBack }) => {
  // "Done looks like" works like the other questions, but is saved on its own.
  const doneQuestion = { question: DONE, multi: false, options: intake.doneOptions };
  const [values, setValues] = useState(() => ({
    ...fromSaved(intake.questions, goal.smartAnswers),
    ...fromSaved([doneQuestion], goal.doneLooksLike ? [{ question: DONE, answers: [goal.doneLooksLike] }] : []),
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = answersOf(values[DONE])[0] || "";
  const ready = done && intake.questions.every((q) => answersOf(values[q.question]).length);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      onDone(
        await saveSmart(goal._id, {
          answers: intake.questions.map((q) => ({ aspect: q.aspect, question: q.question, answers: answersOf(values[q.question]) })),
          doneLooksLike: done,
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
      <p className={styles.lead}>{intake.lead || "Clear and countable, so you always know how far you are."}</p>

      <QuestionList questions={intake.questions} values={values} onChange={setValues} />
      <QuestionList
        questions={[doneQuestion]}
        values={values}
        onChange={setValues}
        placeholder={`One line you could check, e.g. ${intake.doneOptions[0]}`}
      />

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

export default StepSmart;
