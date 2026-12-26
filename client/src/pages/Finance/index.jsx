import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import AppShell from "../../layouts/AppShell";
import PageHeader from "../../components/ui/PageHeader";
import Modal from "../../components/ui/Modal";
import ConfirmModal from "../../components/ui/ConfirmModal";
import ProgressBar from "../../components/ui/ProgressBar";
import ui from "../../components/ui/ui.module.css";
import styles from "./Finance.module.css";
import {
  getTransactions,
  getFinanceSummary,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "../../services/financeService";
import { formatMoney } from "../../utils/format";
import { monthKey, todayKey, formatDay } from "../../utils/date";

const CATEGORIES = {
  expense: ["Food", "Transport", "Education", "Rent", "Shopping", "Health", "Entertainment", "Bills", "Other"],
  income: ["Allowance", "Stipend", "Salary", "Freelance", "Scholarship", "Gift", "Other"],
};

const emptyForm = (type = "expense") => ({
  type,
  amount: "",
  category: CATEGORIES[type][0],
  note: "",
  day: todayKey(),
});

// "2026-12" -> "December 2026"
const monthLabel = (month) =>
  new Date(`${month}-01T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

// Move a "YYYY-MM" key by +/- months.
const shiftMonth = (month, amount) => {
  const [y, m] = month.split("-").map(Number);
  return monthKey(new Date(y, m - 1 + amount, 1));
};

const Finance = () => {
  const [month, setMonth] = useState(monthKey());
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());

  const [toDelete, setToDelete] = useState(null);

  // Bumping `version` makes the effect below run again (= reload the data).
  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    Promise.all([getTransactions(month), getFinanceSummary(month)])
      .then(([list, totals]) => {
        setTransactions(list);
        setSummary(totals);
      })
      .catch((err) => setError(err.message));
  }, [month, version]);

  const openCreate = (type) => {
    setEditingId(null);
    setForm(emptyForm(type));
    setShowForm(true);
  };

  const openEdit = (t) => {
    setEditingId(t._id);
    setForm({ type: t.type, amount: t.amount, category: t.category, note: t.note, day: t.day });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = { ...form, amount: Number(form.amount) };
      if (editingId) await updateTransaction(editingId, data);
      else await createTransaction(data);

      setShowForm(false);
      setError("");
      // Jump to the month of the saved transaction so the user sees it.
      if (data.day.slice(0, 7) !== month) setMonth(data.day.slice(0, 7));
      else load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteTransaction(toDelete._id);
      load();
    } catch (err) {
      setError(err.message);
    }
    setToDelete(null);
  };

  const currency = summary?.currency || "INR";
  const budgetTone = summary?.budgetUsed > 100 ? "danger" : summary?.budgetUsed > 80 ? "warn" : "accent";

  return (
    <AppShell>
      <PageHeader title="Finance" subtitle="Track income and spending, and see where your money goes each month.">
        <button className={ui.btnGhost} onClick={() => openCreate("income")}>
          <Plus size={16} /> Income
        </button>
        <button className={ui.btn} onClick={() => openCreate("expense")}>
          <Plus size={16} /> Expense
        </button>
      </PageHeader>

      <div className={styles.monthNav}>
        <button className={ui.btnGhost} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
          <ChevronLeft size={16} />
        </button>
        <h2>{monthLabel(month)}</h2>
        <button
          className={ui.btnGhost}
          onClick={() => setMonth(shiftMonth(month, 1))}
          disabled={month >= monthKey()}
          aria-label="Next month"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {error && <p className={ui.error}>{error}</p>}

      {summary && (
        <div className={ui.stack}>
          <div className={ui.stats}>
            <div className={ui.stat}>
              <span className={`${ui.statValue} ${styles.income}`}>{formatMoney(summary.income, currency)}</span>
              <span className={ui.statLabel}>Income</span>
            </div>
            <div className={ui.stat}>
              <span className={`${ui.statValue} ${styles.expense}`}>{formatMoney(summary.spent, currency)}</span>
              <span className={ui.statLabel}>Spent</span>
            </div>
            <div className={ui.stat}>
              <span className={ui.statValue}>{formatMoney(summary.balance, currency)}</span>
              <span className={ui.statLabel}>Balance</span>
            </div>
            <div className={ui.stat}>
              <span className={ui.statValue}>
                {summary.budget ? `${summary.budgetUsed}%` : "—"}
              </span>
              <span className={ui.statLabel}>
                {summary.budget ? `of ${formatMoney(summary.budget, currency)} budget` : "No budget set"}
              </span>
              {summary.budget > 0 && <ProgressBar value={summary.budgetUsed} tone={budgetTone} />}
            </div>
          </div>

          <div className={styles.columns}>
            <div className={ui.card}>
              <h3 className={ui.cardTitle}>Transactions</h3>

              {transactions.length === 0 ? (
                <p className={ui.empty}>No transactions this month.</p>
              ) : (
                <div className={ui.list}>
                  {transactions.map((t) => (
                    <div key={t._id} className={ui.listItem}>
                      <div className={styles.txText}>
                        <span>{t.note || t.category}</span>
                        <small>
                          {t.category}, {formatDay(t.day)}
                        </small>
                      </div>
                      <span className={t.type === "income" ? styles.income : styles.expense}>
                        {t.type === "income" ? "+" : "−"}
                        {formatMoney(t.amount, currency)}
                      </span>
                      <button className={ui.iconBtn} onClick={() => openEdit(t)} aria-label="Edit">
                        <Pencil size={14} />
                      </button>
                      <button className={ui.iconBtn} onClick={() => setToDelete(t)} aria-label="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={ui.card}>
              <h3 className={ui.cardTitle}>Spending by category</h3>

              {summary.byCategory.length === 0 ? (
                <p className={ui.empty}>No expenses yet.</p>
              ) : (
                <div className={ui.stack} style={{ gap: 16 }}>
                  {summary.byCategory.map((c) => (
                    <div key={c.category} className={ui.stack} style={{ gap: 6 }}>
                      <div className={ui.spread}>
                        <span className={styles.small}>{c.category}</span>
                        <span className={ui.muted}>
                          {formatMoney(c.amount, currency)} ({Math.round((c.amount / summary.spent) * 100)}%)
                        </span>
                      </div>
                      <ProgressBar value={(c.amount / summary.byCategory[0].amount) * 100} height={6} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={showForm}
        title={`${editingId ? "Edit" : "Add"} ${form.type === "income" ? "income" : "expense"}`}
        onClose={() => setShowForm(false)}
      >
        <form className={ui.form} onSubmit={handleSubmit}>
          <div className={ui.row}>
            <div className={ui.field}>
              <label className={ui.label}>Amount ({currency}) *</label>
              <input
                className={ui.input}
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                autoFocus
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label}>Date</label>
              <input
                className={ui.input}
                type="date"
                value={form.day}
                max={todayKey()}
                onChange={(e) => setForm({ ...form, day: e.target.value })}
                required
              />
            </div>
          </div>

          <div className={ui.field}>
            <label className={ui.label}>Category</label>
            <div className={styles.chips}>
              {CATEGORIES[form.type].map((c) => (
                <button
                  type="button"
                  key={c}
                  className={form.category === c ? ui.pill : ui.pillMuted}
                  onClick={() => setForm({ ...form, category: c })}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className={ui.field}>
            <label className={ui.label}>Note</label>
            <input
              className={ui.input}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Mess bill, bus pass, ..."
            />
          </div>

          <button className={ui.btn} type="submit">
            {editingId ? "Save changes" : "Add"}
          </button>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(toDelete)}
        title="Delete transaction?"
        message={`Delete "${toDelete?.note || toDelete?.category}" (${formatMoney(toDelete?.amount, currency)})?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </AppShell>
  );
};

export default Finance;
