import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: ["income", "expense"],
      required: true,
    },

    amount: {
      type: Number,
      required: [true, "Amount is required."],
      min: [0.01, "Amount must be greater than 0."],
    },

    category: {
      type: String,
      default: "Other",
      trim: true,
    },

    note: {
      type: String,
      default: "",
      trim: true,
    },

    // YYYY-MM-DD, so grouping by month is just day.slice(0, 7)
    day: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for the queries the app runs (always filtered by user).
transactionSchema.index({ user: 1, day: 1 });

export default mongoose.model("Transaction", transactionSchema);
