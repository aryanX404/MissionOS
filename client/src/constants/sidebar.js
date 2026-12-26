import { LuSun, LuTarget, LuRepeat, LuGraduationCap, LuBot, LuSettings } from "react-icons/lu";

// The pages in the navigation. On phones Settings (sideOnly) is behind your
// initial in the top bar, so the tab bar has at most 5 tabs. (studentsOnly: for people who picked Student or
// Both in "About you"). Finance, Journal and Analytics still exist in
// the code but are hidden for now (see routes/AppRoutes.jsx).
export const menu = [
  { title: "Today", icon: LuSun, path: "/dashboard" },
  { title: "Goals", icon: LuTarget, path: "/goals" },
  { title: "Habits", icon: LuRepeat, path: "/habits" },
  { title: "College", icon: LuGraduationCap, path: "/college", studentsOnly: true },
  { title: "Coach", icon: LuBot, path: "/ai-coach" },
  { title: "Settings", icon: LuSettings, path: "/settings", sideOnly: true },
];
