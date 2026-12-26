import { useCallback, useEffect, useRef, useState } from "react";

// The AI's questions for one setup step, kept for this visit so that Back
// doesn't ask again (and doesn't spend another AI answer).
export const levelKey = (goalId) => `missionos-level:${goalId}`;
export const smartKey = (goalId) => `missionos-smart:${goalId}`;

export const readQuestions = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
};

// fetchQuestions must be stable (useCallback). -> { data, error, retry }
export const useQuestions = (key, fetchQuestions) => {
  // Questions kept from before the AI wrote the page's own words are asked again.
  const [data, setData] = useState(() => {
    const kept = readQuestions(key);
    return kept?.heading ? kept : null;
  });
  const [error, setError] = useState("");
  const asked = useRef(false);

  const load = useCallback(
    () =>
      fetchQuestions()
        .then((answer) => {
          sessionStorage.setItem(key, JSON.stringify(answer));
          setData(answer);
        })
        .catch((err) => setError(err.message)),
    [key, fetchQuestions],
  );

  useEffect(() => {
    if (!data && !asked.current) {
      asked.current = true;
      load();
    }
  }, [data, load]);

  const retry = () => {
    setError("");
    load();
  };

  return { data, error, retry };
};
