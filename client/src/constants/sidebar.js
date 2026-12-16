import { LuSun, LuTarget, LuRepeat, LuBot, LuSettings } from "react-icons/lu";

// The pages in the navigation. Finance, Journal and Analytics still exist in
// the code but are hidden for now (see routes/AppRoutes.jsx).
export const menu = [
  { title: "Today", icon: LuSun, path: "/dashboard" },
  { title: "Goals", icon: LuTarget, path: "/goals" },
  { title: "Habits", icon: LuRepeat, path: "/habits" },
  { title: "Coach", icon: LuBot, path: "/ai-coach" },
  { title: "Settings", icon: LuSettings, path: "/settings" },
];
