import Transaction from "../models/Transaction.js";

// Totals for one month. Used by the finance page, dashboard and coach.
export const monthSummary = async (user, month) => {
  const transactions = await Transaction.find({
    user: user._id,
    day: { $gte: `${month}-01`, $lte: `${month}-31` },
  }).lean();

  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const expenses = transactions.filter((t) => t.type === "expense");
  const spent = expenses.reduce((sum, t) => sum + t.amount, 0);

  // { Food: 1200, Travel: 300, ... } sorted biggest first
  const totals = {};
  expenses.forEach((t) => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });
  const byCategory = Object.entries(totals)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    month,
    income,
    spent,
    balance: income - spent,
    budget: user.monthlyBudget,
    budgetUsed: user.monthlyBudget ? Math.round((spent / user.monthlyBudget) * 100) : null,
    currency: user.currency,
    byCategory,
    count: transactions.length,
  };
};
