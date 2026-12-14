import Transaction from "../models/Transaction.js";
import findOwned from "../utils/findOwned.js";
import pick from "../utils/pick.js";
import { dayKeyFrom, isDayKey } from "../utils/date.js";
import { monthSummary } from "../services/financeService.js";

const TRANSACTION_FIELDS = ["type", "amount", "category", "note", "day"];

const MONTH_REGEX = /^\d{4}-\d{2}$/;
const monthFrom = (value) => (MONTH_REGEX.test(value) ? value : dayKeyFrom().slice(0, 7));

// GET /api/finance/transactions?month=YYYY-MM
export const getTransactions = async (req, res) => {
  const month = monthFrom(req.query.month);

  const transactions = await Transaction.find({
    user: req.user.id,
    // Day keys sort as text, so a month is a simple string range.
    day: { $gte: `${month}-01`, $lte: `${month}-31` },
  }).sort({ day: -1, createdAt: -1 });

  res.json(transactions);
};

export const createTransaction = async (req, res) => {
  const data = pick(req.body, TRANSACTION_FIELDS);
  if (!isDayKey(data.day)) data.day = dayKeyFrom();

  const transaction = await Transaction.create({ ...data, user: req.user.id });
  res.status(201).json(transaction);
};

export const updateTransaction = async (req, res) => {
  const transaction = await findOwned(Transaction, req.params.id, req.user.id);
  transaction.set(pick(req.body, TRANSACTION_FIELDS));
  await transaction.save();
  res.json(transaction);
};

export const deleteTransaction = async (req, res) => {
  const transaction = await findOwned(Transaction, req.params.id, req.user.id);
  await transaction.deleteOne();
  res.json({ message: "Transaction deleted.", id: transaction._id });
};

// GET /api/finance/summary?month=YYYY-MM
export const getSummary = async (req, res) => {
  res.json(await monthSummary(req.user, monthFrom(req.query.month)));
};
