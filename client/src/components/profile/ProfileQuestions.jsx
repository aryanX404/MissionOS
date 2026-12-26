// The onboarding questions, as chips. Used by onboarding (one screen each)
// and by Settings (all three). `value` is { profile, focusAreas }.
import Chips from "../ui/Chips";
import styles from "./ProfileQuestions.module.css";
import { BEST_TIMES, CALL_ME, EXPERIENCE, FIELDS, FOCUS_AREAS, MINUTES, ROLES, STUDY_LEVELS, labelFor } from "./options";

const one = (map, value) => {
  const label = map ? labelFor(map, value) : value;
  return label ? [label] : [];
};

const Question = ({ title, children }) => (
  <div className={styles.question}>
    <p className={styles.title}>{title}</p>
    {children}
  </div>
);

// Screen 1: what you do (with a follow-up for students / professionals).
export const RoleQuestions = ({ profile, onChange }) => {
  const set = (patch) => onChange({ ...profile, ...patch });
  const student = profile.role === "student" || profile.role === "both";
  const pro = profile.role === "professional" || profile.role === "both";
  return (
    <>
      <Question title="What do you do?">
        <Chips
          options={Object.keys(ROLES)}
          value={one(ROLES, profile.role)}
          onChange={(v) => set({ role: ROLES[v[0]] || null })}
          label="What do you do"
        />
      </Question>
      {student && (
        <Question title="What are you studying?">
          <Chips
            options={STUDY_LEVELS}
            value={one(null, profile.studyLevel)}
            onChange={(v) => set({ studyLevel: v[0] || "" })}
            label="What are you studying"
          />
        </Question>
      )}
      {pro && (
        <>
          <Question title="Your field">
            <Chips options={FIELDS} value={one(null, profile.field)} onChange={(v) => set({ field: v[0] || "" })} label="Your field" />
          </Question>
          <Question title="Experience">
            <Chips
              options={EXPERIENCE}
              value={one(null, profile.experience)}
              onChange={(v) => set({ experience: v[0] || "" })}
              label="Experience"
            />
          </Question>
        </>
      )}
    </>
  );
};

// What notifications call them; also on screen 1.
export const CallMeQuestion = ({ profile, onChange }) => (
  <Question title="What should we call you?">
    <Chips
      options={Object.keys(CALL_ME)}
      value={one(CALL_ME, profile.callMe || "boss")}
      onChange={(v) => onChange({ ...profile, callMe: CALL_ME[v[0]] || "boss" })}
      label="What should we call you"
    />
  </Question>
);

// Screen 2: free time and the best time of day.
export const TimeQuestions = ({ profile, onChange }) => {
  const set = (patch) => onChange({ ...profile, ...patch });
  return (
    <>
      <Question title="Free time on a weekday">
        <Chips
          options={Object.keys(MINUTES)}
          value={one(MINUTES, profile.weekdayMinutes)}
          onChange={(v) => set({ weekdayMinutes: MINUTES[v[0]] ?? null })}
          label="Free time on a weekday"
        />
      </Question>
      <Question title="Free time on a weekend day">
        <Chips
          options={Object.keys(MINUTES)}
          value={one(MINUTES, profile.weekendMinutes)}
          onChange={(v) => set({ weekendMinutes: MINUTES[v[0]] ?? null })}
          label="Free time on a weekend day"
        />
      </Question>
      <Question title="When do you work best?">
        <Chips
          options={Object.keys(BEST_TIMES)}
          value={one(BEST_TIMES, profile.bestTime)}
          onChange={(v) => set({ bestTime: BEST_TIMES[v[0]] || null })}
          label="When do you work best"
        />
      </Question>
    </>
  );
};

// Screen 3: focus areas (pick any).
export const FocusQuestions = ({ focusAreas, onChange }) => (
  <Question title="What do you want to focus on?">
    <Chips options={FOCUS_AREAS} value={focusAreas} onChange={onChange} multi label="Focus areas" />
  </Question>
);
