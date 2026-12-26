import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../components/auth/ProtectedRoute";
import PublicOnlyRoute from "../components/auth/PublicOnlyRoute";
import Landing from "../pages/Landing";
import Dashboard from "../pages/Dashboard";
import Login from "../pages/Auth/Login";
import Signup from "../pages/Auth/Signup";
import Setup from "../pages/Auth/Setup";
import Goals from "../pages/Goals";
import AICoach from "../pages/AICoach";
import Settings from "../pages/Settings";
import GoalWorkspace from "../pages/Goals/GoalWorkspace";
import GoalSetup from "../pages/Goals/GoalSetup";
import College from "../pages/College";
import Habits from "../pages/Habits";
import WeekReview from "../pages/WeekReview";
import Calendar from "../pages/Calendar";
import Day from "../pages/Day";

// Hidden for now to keep MissionOS simple: the pages, models and API routes
// still exist. To bring one back, import its page, add a route below and an
// entry in constants/sidebar.js.
const HIDDEN_PATHS = ["/finance", "/journal", "/analytics"];

const protect = (page) => <ProtectedRoute>{page}</ProtectedRoute>;

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<PublicOnlyRoute><Landing /></PublicOnlyRoute>} />
    <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
    <Route path="/signup" element={<PublicOnlyRoute><Signup /></PublicOnlyRoute>} />
    <Route path="/setup" element={protect(<Setup />)} />

    <Route path="/dashboard" element={protect(<Dashboard />)} />
    <Route path="/goals" element={protect(<Goals />)} />
    <Route path="/goals/new" element={protect(<GoalSetup />)} />
    <Route path="/goals/:goalId/setup" element={protect(<GoalSetup />)} />
    <Route path="/goals/:goalId" element={protect(<GoalWorkspace />)} />
    <Route path="/goals/long-term/:goalId" element={protect(<GoalWorkspace />)} />
    <Route path="/habits" element={protect(<Habits />)} />
    <Route path="/college" element={protect(<College />)} />
    <Route path="/review" element={protect(<WeekReview />)} />
    <Route path="/calendar" element={protect(<Calendar />)} />
    <Route path="/calendar/:day" element={protect(<Day />)} />
    <Route path="/ai-coach" element={protect(<AICoach />)} />
    <Route path="/settings" element={protect(<Settings />)} />

    {HIDDEN_PATHS.map((path) => (
      <Route key={path} path={path} element={<Navigate to="/dashboard" replace />} />
    ))}

    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export default AppRoutes;
