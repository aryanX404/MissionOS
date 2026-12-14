import { useEffect, useState } from "react";
import { getAIStatus } from "../services/statsService";

// The AI provider can't change while the app runs, so we ask the server once
// and share the answer between every component that uses this hook.
let cached = null;

const useAIStatus = () => {
  const [status, setStatus] = useState(cached);

  useEffect(() => {
    if (cached) return;
    getAIStatus()
      .then((data) => {
        cached = data;
        setStatus(data);
      })
      .catch(() => {});
  }, []);

  return status; // { provider: "openai" | "template", model } or null while loading
};

export default useAIStatus;
