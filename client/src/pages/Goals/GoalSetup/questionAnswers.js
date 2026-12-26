// Answers to a step's questions while they're being picked:
//   { [question]: { picked: [option], custom: "own words" } }
export const OTHER = "Something else";

// Saved answers back into that shape. Words that aren't an option were typed.
export const fromSaved = (questions, saved = []) =>
  Object.fromEntries(
    questions.map((q) => {
      const answers = saved.find((a) => a.question === q.question)?.answers || [];
      const typed = answers.filter((a) => !q.options.includes(a));
      return [
        q.question,
        { picked: [...answers.filter((a) => q.options.includes(a)), ...(typed.length ? [OTHER] : [])], custom: typed.join(", ") },
      ];
    }),
  );

// What gets saved for one question.
export const answersOf = (entry) =>
  (entry?.picked || []).map((a) => (a === OTHER ? entry.custom.trim() : a)).filter(Boolean);
