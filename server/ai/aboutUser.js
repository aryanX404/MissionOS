// The onboarding profile as one short line for the AI ("Student (college).
// Free time: about 1h on weekdays, 2h at weekends; works best in the evening.
// Focus: Career, Skills."). Added to every AI input as `aboutUser`.
import User from "../models/User.js";

const TTL_MS = 60_000;
const cache = new Map();

const minutesText = (m) => (m == null ? "" : m >= 180 ? "3h+" : m >= 60 ? `${m / 60}h` : `${m} min`);

export const describeProfile = (user) => {
  const p = user?.profile || {};
  const parts = [];
  const role = {
    student: `Student${p.studyLevel ? ` (${p.studyLevel})` : ""}`,
    professional: `Working professional${p.field ? ` in ${p.field}` : ""}${p.experience ? `, ${p.experience} experience` : ""}`,
    both: `Studying${p.studyLevel ? ` (${p.studyLevel})` : ""} and working${p.field ? ` in ${p.field}` : ""}${p.experience ? `, ${p.experience} experience` : ""}`,
  }[p.role];
  if (role) parts.push(`${role}.`);
  const free = [
    p.weekdayMinutes != null && `about ${minutesText(p.weekdayMinutes)} on weekdays`,
    p.weekendMinutes != null && `${minutesText(p.weekendMinutes)} at weekends`,
  ].filter(Boolean);
  if (free.length || p.bestTime) {
    parts.push(
      `Free time: ${free.join(", ") || "not given"}${p.bestTime ? `; works best in the ${p.bestTime === "night" ? "late evening" : p.bestTime}` : ""}.`,
    );
  }
  if (user?.focusAreas?.length) parts.push(`Focus: ${user.focusAreas.join(", ")}.`);
  return parts.join(" ");
};

export const aboutUser = async (userId) => {
  if (!userId) return "";
  const key = String(userId);
  const hit = cache.get(key);
  if (hit && hit.at > Date.now() - TTL_MS) return hit.text;
  const user = await User.findById(userId, { profile: 1, focusAreas: 1 }).lean();
  const text = describeProfile(user);
  cache.set(key, { text, at: Date.now() });
  return text;
};

// Settings / onboarding changed it: use the new profile at once.
export const forgetAbout = (userId) => cache.delete(String(userId));

export const ABOUT_NOTE =
  "\nThe input may include aboutUser: background on the user (role, free time, best time of day, focus areas). Use it to pitch the level, examples and timing; don't repeat it back.";
