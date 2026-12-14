import { get, post, patch, del } from "./api";

export const getTransactions = (month) => get("/finance/transactions", { month });
export const getFinanceSummary = (month) => get("/finance/summary", { month });
export const createTransaction = (data) => post("/finance/transactions", data);
export const updateTransaction = (id, data) => patch(`/finance/transactions/${id}`, data);
export const deleteTransaction = (id) => del(`/finance/transactions/${id}`);
