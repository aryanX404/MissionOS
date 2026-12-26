// The onboarding questions' chips: label -> stored value.
export const ROLES = { Student: "student", "Working professional": "professional", Both: "both", "Something else": "other" };
export const STUDY_LEVELS = ["School", "College / university", "Postgraduate", "Self-taught / bootcamp"];
export const FIELDS = ["Tech", "Business", "Design", "Healthcare", "Education", "Other"];
export const EXPERIENCE = ["Under 2 years", "2–5 years", "5+ years"];
export const MINUTES = { "15 min": 15, "30 min": 30, "1 hour": 60, "2 hours": 120, "3h+": 180 };
export const BEST_TIMES = { Morning: "morning", Afternoon: "afternoon", Evening: "evening", "Late night": "night" };
// What notifications call them ("Boss Aryan").
export const CALL_ME = { Boss: "boss", Champ: "champ", Captain: "captain", King: "king", Queen: "queen", "Just my name": "name" };
export const FOCUS_AREAS = ["Career", "Studies", "Health & fitness", "New skills", "Languages", "Creative", "Money", "Personal"];

export const labelFor = (map, value) => Object.keys(map).find((k) => map[k] === value);

const detail = (p) => {
  const study = p.role === "student" || p.role === "both" ? p.studyLevel : "";
  const work = p.role === "professional" || p.role === "both" ? [p.field, p.experience].filter(Boolean).join(", ") : "";
  return [study, work].filter(Boolean).join("; ");
};

// "Student (College / university) · 1 hour on weekdays · …" for Settings.
export const profileSummary = (user) => {
  const p = user?.profile || {};
  const role = labelFor(ROLES, p.role);
  return [
    role && [role, detail(p)].filter(Boolean).join(": "),
    p.weekdayMinutes != null && `${labelFor(MINUTES, p.weekdayMinutes)} on weekdays`,
    p.weekendMinutes != null && `${labelFor(MINUTES, p.weekendMinutes)} at weekends`,
    p.bestTime && `best in the ${labelFor(BEST_TIMES, p.bestTime).toLowerCase()}`,
  ].filter(Boolean);
};
