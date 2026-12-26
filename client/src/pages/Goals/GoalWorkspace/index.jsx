import styles from "./GoalWorkspace.module.css";
import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarCheck, ChevronDown, ChevronRight, History, MessageCircle, Pencil, SlidersHorizontal, Trash2 } from "lucide-react";
import AppShell from "../../../layouts/AppShell";
import RoadmapSection from "./components/RoadmapSection";
import GoalModal from "../components/GoalModal";
import { inSetup } from "../../../utils/goals";
import MissionCard from "../../../components/missions/MissionCard";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import Modal from "../../../components/ui/Modal";
import ProgressBar from "../../../components/ui/ProgressBar";
import MilestoneEditor from "../../../components/plan/MilestoneEditor";
import PlanDiff from "../../../components/plan/PlanDiff";
import PlanHistory from "../../../components/plan/PlanHistory";
import GoalChat from "../../../components/plan/GoalChat";
import WeekCard from "../../../components/plan/WeekCard";
import SmartGoal from "../../../components/plan/SmartGoal";
import MilestoneMoment from "../../../components/plan/MilestoneMoment";
import ui from "../../../components/ui/ui.module.css";
import { formatDate, formatDay, todayKey } from "../../../utils/date";
import {
  getGoalById,
  updateGoal,
  deleteGoal,
  getPlan,
  fillPlanWeeks,
  setItemKnown,
  applyPlan,
  restorePlanVersion,
} from "../../../services/goalService";
import { showToast } from "../../../utils/toast";
import { forget } from "../../../utils/cache";
import { getGoalMission } from "../../../services/missionService";
import { computeProgress, phaseLine, toPhases } from "../../../utils/progress";
import { planDiff } from "../../../utils/planDiff";
import { statusOf } from "../../../utils/tasks";

const doneCount = (mission) => (mission?.tasks || []).filter((t) => statusOf(t) === "done").length;

// Roadmap documents -> the editor's milestone list.
const toList = (roadmap) =>
  roadmap.map((m) => ({
    milestoneId: m._id,
    title: m.title,
    description: m.description || "",
    items: m.focus || [],
    estimatedWeeks: m.estimatedWeeks || Math.max(1, Math.round((m.durationDays || 14) / 7)),
    status: m.status,
  }));

// "Adjust plan": edit the milestones, see what changes, then Apply or Cancel.
const AdjustPlan = ({ roadmap, onApply, onClose }) => {
  const [before] = useState(() => toList(roadmap));
  const [list, setList] = useState(before);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const diff = planDiff(before, list.filter((m) => m.title.trim()));
  const empty = list.some((m) => !m.title.trim());

  const apply = async () => {
    setBusy(true);
    setError("");
    try {
      await onApply(list);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal isOpen title="Adjust plan" onClose={onClose} width={640}>
      <div className={styles.adjust}>
        <p className={styles.note}>Nothing changes until you tap Apply. Every change can be undone from Plan history.</p>
        <MilestoneEditor milestones={list} onChange={setList} />
        <h3 className={styles.diffTitle}>Changes</h3>
        <PlanDiff diff={diff} />
        {error && <p className={ui.error}>{error}</p>}
        <div className={styles.adjustActions}>
          <button className={ui.btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button className={ui.btn} onClick={apply} disabled={busy || empty || diff.length === 0}>
            {busy ? "Applying…" : "Apply"}
          </button>
        </div>
      </div>
    </Modal>
  );
};

// One goal: what and why, progress, this week, today's tasks, milestones.
// The answers alone ("Only present tense · Need slow, clear speech"); older
// goals only have the free text.
const levelText = (goal) => {
  const asked = goal.levelAnswers || [];
  if (!asked.length) return goal.startingLevel;
  // Anything after the answered questions is the "Anything else?" text.
  const other = (goal.startingLevel || "").split(" · ").slice(asked.length);
  return [...asked.flatMap((a) => a.answers || []), ...other].join(" · ");
};

const GoalWorkspace = () => {
  const { goalId } = useParams();
  const navigate = useNavigate();

  const [goal, setGoal] = useState(null);
  const [roadmap, setRoadmap] = useState([]);
  // The roadmap as months -> weeks, and this week's tasks by day.
  const [months, setMonths] = useState([]);
  const [days, setDays] = useState([]);
  const [filling, setFilling] = useState(false);
  const [week, setWeek] = useState(null);
  // Locked plans: the week card (proposal / this week / week end), the
  // milestone-based progress and a just-finished milestone.
  const [card, setCard] = useState(null);
  const [planProgress, setPlanProgress] = useState(null);
  const [celebrate, setCelebrate] = useState(null);
  const [search, setSearch] = useSearchParams();
  const [mission, setMission] = useState(null);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showAdjust, setShowAdjust] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  // Today's "Talk it through" opens the goal with ?chat=1.
  const [showChat, setShowChat] = useState(() => search.get("chat") === "1");
  const [busyItem, setBusyItem] = useState("");
  // Finished tasks from before today's, so progress moves as today's are ticked.
  const [doneBefore, setDoneBefore] = useState(0);

  const load = useCallback(
    () =>
      Promise.all([getGoalById(goalId), getPlan(goalId, todayKey()), getGoalMission(goalId)]).then(
        ([goalData, plan, missionData]) => {
          // A goal still in setup has no plan page yet.
          if (inSetup(goalData)) {
            navigate(`/goals/${goalId}/setup`, { replace: true });
            return;
          }
          setGoal(goalData);
          setRoadmap(plan.roadmap);
          setMonths(plan.months);
          setDays(plan.days);
          setWeek(plan.week);
          setCard(plan.card);
          setPlanProgress(plan.progress ?? null);
          setCelebrate(plan.celebrate);
          setMission(missionData);
          setDoneBefore(Math.max(0, (goalData.tasksDone ?? doneCount(missionData)) - doneCount(missionData)));
        },
      ),
    [goalId, navigate],
  );

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [load]);

  // Dates and weeks move with the plan: read them again after a change.
  const refreshMonths = () =>
    getPlan(goalId, todayKey())
      .then((plan) => {
        setMonths(plan.months);
        setDays(plan.days);
      })
      .catch(() => {}); // the milestones above are already right

  // "Plan every week": the AI outlines the weeks that have no plan yet.
  const handleFill = async () => {
    setFilling(true);
    try {
      const data = await fillPlanWeeks(goalId, todayKey());
      setRoadmap(data.roadmap);
      setMonths(data.months);
    } catch (err) {
      showToast(err.message);
    } finally {
      setFilling(false);
    }
  };

  const handleEdit = async (updates) => {
    setGoal(await updateGoal(goalId, { ...updates, day: todayKey() }));
    setShowEdit(false);
  };

  const handleDelete = async () => {
    try {
      await deleteGoal(goalId);
      forget("goals");
      navigate("/goals", { replace: true });
    } catch (err) {
      setError(err.message);
      setShowDelete(false);
    }
  };

  // "Already know this": the plan skips the item; the milestone needs fewer tasks.
  const handleKnown = async (phase, item, known) => {
    try {
      setBusyItem(`${phase._id}:${item}`);
      const data = await setItemKnown(goalId, phase._id, item, known, todayKey());
      setGoal(data.goal);
      setRoadmap(data.roadmap);
    } catch (err) {
      showToast(`Couldn't save that. ${err.message}`);
    } finally {
      setBusyItem("");
    }
  };

  const moveDeadline = async () => {
    try {
      setGoal(await updateGoal(goalId, { deadline: goal.reality.finishDay, day: todayKey() }));
      showToast(`Deadline moved to ${formatDay(goal.reality.finishDay)}`);
    } catch (err) {
      setError(err.message);
    }
  };

  // After a change: show the new plan, with Undo back to the version before.
  const afterChange = (data, message, undoTo) => {
    setGoal(data.goal);
    setRoadmap(data.roadmap);
    refreshMonths();
    forget("goals");
    showToast(message, {
      duration: 10000,
      action: {
        label: "Undo",
        onClick: async () => {
          try {
            const back = await restorePlanVersion(goalId, undoTo, data.goal.planVersion, todayKey());
            setGoal(back.goal);
            setRoadmap(back.roadmap);
            refreshMonths();
            showToast(`Back to version ${undoTo}.`);
          } catch (err) {
            showToast(`Couldn't undo. ${err.message}`);
          }
        },
      },
    });
  };

  const handleApply = async (milestones) => {
    const before = goal.planVersion;
    const data = await applyPlan(goalId, { milestones, baseVersion: before, day: todayKey() });
    setShowAdjust(false);
    afterChange(data, `Plan updated (version ${data.version}).`, before);
  };

  const closeChat = useCallback(() => {
    setShowChat(false);
    setSearch({}, { replace: true });
  }, [setSearch]);

  // A week card changed: replace it, or reload when the plan moved with it.
  const handleWeekChange = (next, { reload, progress } = {}) => {
    if (progress != null) setPlanProgress(progress);
    if (reload) {
      forget("goals");
      load().catch((err) => setError(err.message));
      return;
    }
    setCard(next);
  };

  // A suggestion from the review chat was applied (a new version).
  const handleChatApplied = (data, message) => {
    if (data.roadmap) afterChange(data, `Plan updated (version ${data.version}).`, message.proposal.baseVersion);
  };

  const handleRestore = async (version) => {
    const before = goal.planVersion;
    try {
      const data = await restorePlanVersion(goalId, version, before, todayKey());
      setShowHistory(false);
      afterChange(data, `Restored version ${version}.`, before);
    } catch (err) {
      showToast(err.message);
    }
  };

  if (error && !goal) {
    return (
      <AppShell>
        <div className={ui.empty}>
          <p>{error}</p>
          <Link className={ui.btnGhost} to="/goals">
            Back to goals
          </Link>
        </div>
      </AppShell>
    );
  }

  if (!goal) return <AppShell />;

  const locked = goal.planStatus === "locked";
  const phases = toPhases(roadmap);
  // The last milestone ends after the deadline (e.g. after adding one).
  const lastEnd = roadmap.length ? roadmap[roadmap.length - 1].endDate : null;
  const overrun =
    lastEnd && goal.deadline && String(lastEnd).slice(0, 10) > String(goal.deadline).slice(0, 10) ? lastEnd : null;
  const tasksDone = doneBefore + doneCount(mission);
  const progress = locked ? (planProgress ?? goal.progress) : phases.length ? computeProgress(phases, tasksDone).progress : goal.progress;
  const current = roadmap.findIndex((m) => m.status === "active");
  const progressLine = locked
    ? current === -1
      ? roadmap.length && roadmap.every((m) => m.status === "completed")
        ? "Every milestone complete"
        : ""
      : `Milestone ${current + 1} of ${roadmap.length}: ${roadmap[current].title}`
    : phases.length
      ? phaseLine(phases, tasksDone)
      : "";
  const planActions = locked && (
    <div className={styles.planActions}>
      <button onClick={() => setShowChat(true)}>
        <MessageCircle size={18} aria-hidden="true" /> Talk it through <ChevronRight size={18} aria-hidden="true" />
      </button>
      <button onClick={() => setShowAdjust(true)}>
        <SlidersHorizontal size={18} aria-hidden="true" /> Adjust plan <ChevronRight size={18} aria-hidden="true" />
      </button>
      <button onClick={() => setShowHistory(true)}>
        <History size={18} aria-hidden="true" /> Plan history <ChevronRight size={18} aria-hidden="true" />
      </button>
      <Link to="/review">
        <CalendarCheck size={18} aria-hidden="true" /> Last week&apos;s review <ChevronRight size={18} aria-hidden="true" />
      </Link>
    </div>
  );
  const weekSlot = card && (
    <WeekCard
      key={`${card.week._id}-${card.type}`}
      card={card}
      goalTitle={goal.title}
      showGoal={false}
      onChange={handleWeekChange}
      onTalk={() => setShowChat(true)}
    />
  );

  return (
    <AppShell>
      <section className={styles.workspace}>
        <Link className={styles.back} to="/goals">
          <ArrowLeft size={16} aria-hidden="true" /> Goals
        </Link>

        <div className={styles.titleRow}>
          <h1 className={styles.title}>{goal.title}</h1>
          <div className={styles.actions}>
            <button className={styles.iconBtn} onClick={() => setShowEdit(true)} aria-label="Edit goal" title="Edit goal">
              <Pencil size={16} />
            </button>
            <button
              className={`${styles.iconBtn} ${styles.danger}`}
              onClick={() => setShowDelete(true)}
              aria-label="Delete goal"
              title="Delete goal"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {goal.planStatus === "review" && (
          <div className={styles.banner} role="status">
            <p>Make this a SMART goal: a few questions about your level and target, then a new month-by-month roadmap. Your finished tasks stay.</p>
            <Link className={ui.btn} to={`/goals/${goal._id}/setup`}>
              Make it SMART
            </Link>
          </div>
        )}

        {goal.description && <p className={styles.description}>{goal.description}</p>}

        <div className={styles.summary}>
          <div className={styles.progressHead}>
            <span className={`num ${styles.percent}`}>{progress}%</span>
            {progressLine && <span className={styles.phaseLine}>{progressLine}</span>}
          </div>
          <ProgressBar value={progress} height={8} label="Goal progress" />

          <dl className={styles.facts}>
            <div>
              <dt>Due</dt>
              <dd>{goal.deadline ? formatDate(goal.deadline) : "No deadline"}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>
                <span className="num">{goal.estimatedDailyHours}h</span> a day
              </dd>
            </div>
            <div>
              <dt>{goal.status === "active" ? "Pace" : "Status"}</dt>
              <dd>
                {goal.status !== "active" ? (
                  goal.status
                ) : goal.feasibility?.verdict ? (
                  <span className={`${styles.feasible} ${styles[goal.feasibility.verdict]}`}>{goal.feasibility.verdict}</span>
                ) : (
                  "Not checked"
                )}
              </dd>
            </div>
          </dl>

          {overrun && (
            <p className={styles.overrun} role="status">
              Your milestones run to {formatDay(overrun)}, after your deadline.{" "}
              {locked && (
                <button className={styles.inlineLink} onClick={() => setShowChat(true)}>
                  Talk it through
                </button>
              )}
            </p>
          )}

          {(levelText(goal) || goal.doneLooksLike || goal.smart?.specific) && (
            <details className={styles.about}>
              <summary>
                {goal.smart?.specific ? "Your SMART goal" : "What this plan is based on"} <ChevronDown size={16} aria-hidden="true" />
              </summary>
              {goal.smart?.specific && (
                <div className={styles.smart}>
                  <SmartGoal smart={goal.smart} deadline={goal.deadline} hoursPerDay={goal.estimatedDailyHours} />
                </div>
              )}
              {goal.doneLooksLike && (
                <p>
                  <strong>Done looks like:</strong> {goal.doneLooksLike}
                </p>
              )}
              {levelText(goal) && (
                <p>
                  <strong>Your level:</strong> {levelText(goal)}
                </p>
              )}
            </details>
          )}
        </div>

        {celebrate?.milestone && (
          <MilestoneMoment goalId={goal._id} goalTitle={goal.title} celebrate={celebrate} onDone={() => setCelebrate(null)} />
        )}

        {goal.reality && goal.reality.realistic === false && goal.status === "active" && (
          <div className={styles.warning} role="status">
            <p>
              At this pace you&apos;ll finish around <strong>{formatDay(goal.reality.finishDay)}</strong>
              {goal.deadline && <> (deadline {formatDate(goal.deadline)})</>}
              {goal.reality.neededHoursPerDay ? (
                <>
                  . On time needs about <span className="num">{goal.reality.neededHoursPerDay}h</span> a day.
                </>
              ) : (
                "."
              )}
            </p>
            <div className={styles.warningActions}>
              <button className={ui.btnGhost} onClick={moveDeadline}>
                Move deadline
              </button>
              {locked && (
                <button className={ui.btnGhost} onClick={() => setShowAdjust(true)}>
                  Reduce scope
                </button>
              )}
              {locked && (
                <button className={ui.btnGhost} onClick={() => setShowChat(true)}>
                  Talk it through
                </button>
              )}
            </div>
          </div>
        )}

        {error && <p className={ui.error}>{error}</p>}

        {/* Phone: one column, today's tasks before the milestones once there
            are any. Desktop: milestones on the left, today beside them. */}
        <div className={mission ? `${styles.columns} ${styles.todayFirst}` : styles.columns}>
          <div className={styles.planColumn}>
            {!locked && week && (
              <div className={styles.thisWeek}>
                <p className={styles.weekLabel}>This week: {week.focus}</p>
                {week.targets?.length > 0 && (
                  <ul>
                    {week.targets.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <RoadmapSection
              roadmap={roadmap}
              months={months}
              // Today's tasks as ticked on this page, not as first loaded.
              days={days.map((d) => (mission && d.day === mission.day ? { ...d, tasks: mission.tasks } : d))}
              onKnown={handleKnown}
              busyItem={busyItem}
              weekSlot={locked ? weekSlot : undefined}
              onFill={handleFill}
              filling={filling}
            />
          </div>

          <div className={styles.todayColumn}>
            <h2 className={styles.sectionTitle}>Today</h2>
            {mission ? (
              <MissionCard mission={mission} onChange={setMission} showGoal={false} />
            ) : (
              <p className={styles.note}>
                {goal.status !== "active"
                  ? "This goal is paused."
                  : card && card.type !== "week"
                    ? card.type === "weekEnd"
                      ? "This week is ending. Choose what happens with it in the roadmap."
                      : "Next week is ready in the roadmap. Its tasks start on Monday."
                    : "Today's tasks come with today's plan."}
              </p>
            )}

            {planActions}
          </div>
        </div>
      </section>

      {showEdit && (
        <GoalModal isOpen title="Edit goal" goal={goal} onClose={() => setShowEdit(false)} onSubmit={handleEdit} />
      )}

      {showAdjust && <AdjustPlan roadmap={roadmap} onApply={handleApply} onClose={() => setShowAdjust(false)} />}

      {showChat && (
        <GoalChat goal={goal} stage="locked" onClose={closeChat} onApplied={handleChatApplied} />
      )}

      {showHistory && (
        <PlanHistory
          goalId={goal._id}
          currentVersion={goal.planVersion}
          onClose={() => setShowHistory(false)}
          onRestore={handleRestore}
        />
      )}

      <ConfirmModal
        isOpen={showDelete}
        title="Delete goal?"
        message={`"${goal.title}" and its plan and tasks will be deleted.`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </AppShell>
  );
};

export default GoalWorkspace;
