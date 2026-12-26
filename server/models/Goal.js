import mongoose from "mongoose";

export const GOAL_CATEGORIES = [
  "longTerm",
  "academics",
  "career",
  "projects",
  "sports",
  "health",
  "personal",
];

const milestoneSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  dueDate: { type: Date, default: null },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
});

const noteSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

const goalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: [true, "Title is required."],
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    category: {
      type: String,
      required: true,
      enum: GOAL_CATEGORIES,
    },

    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },

    deadline: Date,

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    status: {
      type: String,
      enum: ["active", "paused", "completed", "archived"],
      default: "active",
    },

    roadmapGenerated: {
      type: Boolean,
      default: false,
    },

    currentPhase: {
      type: Number,
      default: 1,
    },

    // Tasks completed for this goal, all days together. Goal progress and the
    // current phase come from this (services/progressService.js).
    tasksDone: {
      type: Number,
      default: null,
    },

    // The AI's running summary of the journey so far (at most 300 words),
    // sent back to it with every plan so it remembers what happened.
    journeySummary: {
      type: String,
      default: "",
    },

    // What the user already knows / has done ("basic Python, did turtlesim").
    // Sent to the AI so it doesn't plan those things.
    startingLevel: {
      type: String,
      default: "",
      maxlength: 600,
    },

    // Deadline reality check (services/realityService.js), refreshed with the
    // roadmap and each daily plan.
    reality: {
      checkedDay: String,
      remainingHours: Number,
      finishDay: String, // at the current pace
      realistic: Boolean,
      neededHoursPerDay: Number,
    },

    // ---- Goal hierarchy (Goal -> milestones -> weekly focus -> daily tasks) ----
    // draft: being set up; review: plan proposed, not locked yet (old goals
    // start here too, with their old roadmap still running); locked: the plan
    // only changes through Apply on a diff (services/planService.js).
    planStatus: {
      type: String,
      enum: ["draft", "review", "locked"],
      default: "draft",
    },

    // Step 2 of goal setup: the AI's level questions and the chips picked.
    levelAnswers: [
      {
        _id: false,
        question: String,
        answers: [String],
      },
    ],

    // Step 3: the AI's follow-up questions (specific, measurable, relevant),
    // based on the level, and the answers.
    smartAnswers: [
      {
        _id: false,
        aspect: String, // specific | measurable | relevant
        question: String,
        answers: [String],
      },
    ],

    // The goal in SMART form, written by the AI with the plan and editable
    // before locking. Time-bound isn't stored: it is always `deadline`.
    smart: {
      type: { _id: false, specific: String, measurable: String, achievable: String, relevant: String },
      default: undefined,
    },

    // The user's day (YYYY-MM-DD) the plan was first locked. The calendar
    // marks it. Null for drafts and goals from before this existed.
    startedOn: { type: String, default: null },

    // "Done looks like": one line, picked from the AI's options or typed.
    doneLooksLike: { type: String, default: "", maxlength: 200 },

    // Step 4: can this be done by the deadline at hoursPerDay?
    feasibility: {
      verdict: { type: String, enum: ["realistic", "tight", "unrealistic"] },
      suggestedDeadline: String, // YYYY-MM-DD
      reason: String,
      totalHours: Number,
      checkedFor: String, // "deadline|hours" the verdict is for
    },

    // Step 5: the proposed plan, edited in step 6 and written as roadmap
    // milestones when the plan is locked.
    draftPlan: {
      milestones: [
        {
          _id: false,
          key: String,
          title: String,
          description: String,
          items: [String],
          estimatedWeeks: Number,
          weeks: [{ _id: false, focus: String, outcome: String }],
          userEdited: Boolean,
        },
      ],
      firstWeek: { focus: String, targets: [String] },
      source: String,
    },

    // Version of the locked plan (PlanVersion has a snapshot of each).
    planVersion: { type: Number, default: 0 },

    // Tasks done before the current plan was locked: progress counts from here.
    tasksBase: { type: Number, default: 0 },
    // A milestone just finished: Today shows the moment once, then clears it.
    celebrate: {
      type: { milestone: String, next: String, at: Date },
      default: undefined,
    },

    estimatedDailyHours: {
      type: Number,
      default: 2,
      min: 0.25,
      max: 16,
    },

    lastAIGeneratedAt: {
      type: Date,
      default: null,
    },

    completed: {
      type: Boolean,
      default: false,
    },

    milestones: [milestoneSchema],

    notes: [noteSchema],
  },
  {
    timestamps: true,
  },
);

// Progress comes from completed tasks (services/progressService.js), not from
// milestones. This only keeps the old `completed` flag in step with `status`.
goalSchema.methods.syncProgress = function () {
  this.completed = this.status === "completed";
};

// Goals that get daily tasks: active, with a roadmap (a locked plan, or an
// older goal whose old roadmap keeps running until its new plan is locked).
// Drafts and plans still in setup get none.
export const PLANNED_GOALS = { status: "active", roadmapGenerated: true };

// Indexes for the queries the app runs (always filtered by user).
goalSchema.index({ user: 1, status: 1 });
goalSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model("Goal", goalSchema);
