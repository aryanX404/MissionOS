// Onboarding: 3 short screens of chips, saved as the user's profile.
//   1. What you do (student / professional follow-ups)
//   2. Free time on weekdays and weekends, best time of day
//   3. Focus areas -> create the first goal, or skip
// Each screen saves as you go; everything can be changed later in Settings,
// and the AI uses it as background.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ui from "../../../components/ui/ui.module.css";
import styles from "../shared/Auth.module.css";
import { CallMeQuestion, RoleQuestions, TimeQuestions, FocusQuestions } from "../../../components/profile/ProfileQuestions";
import { getMe, saveOnboarding } from "../../../services/userService";
import { getStoredUser } from "../../../utils/storage";

const SCREENS = [
  { title: "A bit about you", subtitle: "So your plans fit your level and your days." },
  { title: "Your time", subtitle: "A rough guess is fine. Plans start from this." },
  { title: "Your focus", subtitle: "Pick any. Then set up your first goal." },
];

const Setup = () => {
  const navigate = useNavigate();
  const stored = getStoredUser();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState(() => stored?.profile || {});
  const [focusAreas, setFocusAreas] = useState(() => stored?.focusAreas || []);
  const touched = useRef(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  // The stored copy may be old (or from before a Google sign-in): use the server's.
  useEffect(() => {
    getMe()
      .then((fresh) => {
        if (touched.current) return; // don't overwrite what they've picked meanwhile
        setProfile(fresh.profile || {});
        setFocusAreas(fresh.focusAreas || []);
      })
      .catch(() => {});
  }, []);

  const changeProfile = (p) => {
    touched.current = true;
    setProfile(p);
  };
  const changeFocus = (f) => {
    touched.current = true;
    setFocusAreas(f);
  };

  const save = async (extra = {}) => saveOnboarding({ profile, focusAreas, ...extra });

  const next = async () => {
    setBusy("next");
    setError("");
    try {
      await save();
      setStep((s) => s + 1);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const finish = async (to) => {
    setBusy(to);
    setError("");
    try {
      await save({ done: true });
      navigate(to, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  };

  const screen = SCREENS[step];
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.steps} aria-label={`Step ${step + 1} of 3`}>
          {SCREENS.map((s, i) => (
            <span key={s.title} className={i <= step ? styles.stepOn : ""} />
          ))}
        </div>
        <h1 className={styles.title}>{screen.title}</h1>
        <p className={styles.subtitle}>{screen.subtitle}</p>

        {step === 0 && (
          <>
            <RoleQuestions profile={profile} onChange={changeProfile} />
            <CallMeQuestion profile={profile} onChange={changeProfile} />
          </>
        )}
        {step === 1 && <TimeQuestions profile={profile} onChange={changeProfile} />}
        {step === 2 && <FocusQuestions focusAreas={focusAreas} onChange={changeFocus} />}

        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}

        {step < 2 ? (
          <div className={styles.actions}>
            {step > 0 ? (
              <button className={styles.linkBtn} onClick={() => setStep((s) => s - 1)} disabled={Boolean(busy)}>
                Back
              </button>
            ) : (
              <button className={styles.linkBtn} onClick={() => finish("/dashboard")} disabled={Boolean(busy)}>
                Skip setup
              </button>
            )}
            <button className={ui.btn} onClick={next} disabled={Boolean(busy)}>
              {busy === "next" ? "Saving…" : "Continue"}
            </button>
          </div>
        ) : (
          <div className={styles.actions}>
            <button className={styles.linkBtn} onClick={() => finish("/dashboard")} disabled={Boolean(busy)}>
              {busy === "/dashboard" ? "Saving…" : "Skip for now"}
            </button>
            <button className={ui.btn} onClick={() => finish("/goals/new")} disabled={Boolean(busy)}>
              {busy === "/goals/new" ? "Saving…" : "Create my first goal"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
};

export default Setup;
