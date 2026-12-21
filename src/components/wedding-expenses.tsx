"use client";

import { useState, type FormEvent } from "react";
import { EXPENSE_CATEGORIES, type ExpenseCategory, type ExpenseSummary, type WeddingExpense } from "@/lib/expenses/types";

type ExpenseForm = { description: string; vendorName: string; category: ExpenseCategory; expenseDate: string; totalPayable: string; amountPaid: string; notes: string };
const emptyForm: ExpenseForm = { description: "", vendorName: "", category: "OTHER", expenseDate: "", totalPayable: "", amountPaid: "0", notes: "" };
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const formatAmount = (paise: number) => inr.format(paise / 100);
const PAGE_SIZE = 50;

function formFromExpense(expense: WeddingExpense): ExpenseForm {
  return {
    description: expense.description,
    vendorName: expense.vendorName,
    category: expense.category,
    expenseDate: expense.expenseDate,
    totalPayable: (expense.totalPayablePaise / 100).toFixed(2),
    amountPaid: (expense.amountPaidPaise / 100).toFixed(2),
    notes: expense.notes,
  };
}

export default function WeddingExpenses({ slug, initialExpenses, initialSummary, initialHasMore, initialNextOffset }: { slug: string; initialExpenses: WeddingExpense[]; initialSummary: ExpenseSummary; initialHasMore: boolean; initialNextOffset: number }) {
  const [expenses, setExpenses] = useState(initialExpenses);
  const [summary, setSummary] = useState(initialSummary);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [nextOffset, setNextOffset] = useState(initialNextOffset);
  const [form, setForm] = useState<ExpenseForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const api = `/api/workspace/${encodeURIComponent(slug)}/expenses`;

  function updateField<K extends keyof ExpenseForm>(key: K, value: ExpenseForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function refreshFirstPage() {
    const response = await fetch(`${api}?offset=0&limit=${PAGE_SIZE}`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Expense records could not be refreshed.");
    setExpenses(result.expenses);
    setSummary(result.summary);
    setHasMore(result.hasMore);
    setNextOffset(result.nextOffset);
  }

  async function loadMore() {
    setLoadingMore(true);
    setMessage("");
    try {
      const response = await fetch(`${api}?offset=${nextOffset}&limit=${PAGE_SIZE}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "Older expenses could not be loaded."); return; }
      setExpenses((current) => [...current, ...result.expenses]);
      setSummary(result.summary);
      setHasMore(result.hasMore);
      setNextOffset(result.nextOffset);
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setLoadingMore(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(editingId ? `${api}/${editingId}` : api, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "The expense could not be saved."); return; }
      setSummary(result.summary);
      await refreshFirstPage();
      setForm(emptyForm);
      setEditingId(null);
      setMessage(editingId ? "Expense updated." : "Expense saved.");
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(false); }
  }

  async function remove(expense: WeddingExpense) {
    if (!window.confirm(`Remove “${expense.description}” from the expense list?`)) return;
    setBusyId(expense.id);
    setMessage("");
    try {
      const response = await fetch(`${api}/${expense.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "The expense could not be removed."); return; }
      setExpenses((current) => current.filter((item) => item.id !== expense.id));
      setSummary(result.summary);
      setNextOffset((current) => Math.max(0, current - 1));
      if (editingId === expense.id) { setEditingId(null); setForm(emptyForm); }
      setMessage("Expense removed.");
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusyId(null); }
  }

  function edit(expense: WeddingExpense) {
    setEditingId(expense.id);
    setForm(formFromExpense(expense));
    setMessage("");
    document.getElementById("expense-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return <div className="expense-page-layout">
    <section className="admin-stat-grid expense-summary-grid" aria-label="Expense totals">
      <article className="admin-stat-card"><span className="admin-stat-label">TOTAL PAYABLE</span><strong>{formatAmount(summary.totalPayablePaise)}</strong><small>{summary.expenseCount} recorded {summary.expenseCount === 1 ? "expense" : "expenses"}</small></article>
      <article className="admin-stat-card"><span className="admin-stat-label">AMOUNT PAID</span><strong>{formatAmount(summary.totalPaidPaise)}</strong><small>Payments recorded so far</small></article>
      <article className="admin-stat-card"><span className="admin-stat-label">AMOUNT PENDING</span><strong>{formatAmount(summary.totalPendingPaise)}</strong><small>Payable less paid</small></article>
    </section>

    <section id="expense-form" className="admin-panel expense-form-panel">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">WEDDING COSTS</p><h2>{editingId ? "Edit expense" : "Add an expense"}</h2></div>{editingId && <button className="expense-cancel-button" type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel edit</button>}</div>
      <p className="expense-help">Record actual costs and payments. Pending is calculated automatically from payable minus paid.</p>
      <form className="expense-form" onSubmit={(event) => void save(event)}>
        <label>Description<input required minLength={2} maxLength={140} value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="e.g. Sangeet venue deposit"/></label>
        <label>Category<select value={form.category} onChange={(event) => updateField("category", event.target.value as ExpenseCategory)}>{EXPENSE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Vendor or recipient <span>Optional</span><input maxLength={140} value={form.vendorName} onChange={(event) => updateField("vendorName", event.target.value)} placeholder="Business or person"/></label>
        <label>Expense date<input required type="date" value={form.expenseDate} onChange={(event) => updateField("expenseDate", event.target.value)}/></label>
        <label>Total payable (₹)<input required inputMode="decimal" pattern="(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,2})?" value={form.totalPayable} onChange={(event) => updateField("totalPayable", event.target.value)} placeholder="0.00"/></label>
        <label>Amount paid (₹)<input required inputMode="decimal" pattern="(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,2})?" value={form.amountPaid} onChange={(event) => updateField("amountPaid", event.target.value)} placeholder="0.00"/></label>
        <label className="expense-notes-field">Notes <span>Optional</span><textarea rows={3} maxLength={1000} value={form.notes} onChange={(event) => updateField("notes", event.target.value)} placeholder="Payment reference, booking details, or a reminder"/></label>
        <div className="expense-submit-row"><button className="admin-event-cta" type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Save expense"}</button>{message && <p role="status" className="expense-message">{message}</p>}</div>
      </form>
    </section>

    <section className="admin-panel expense-list-panel">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">PAYMENT RECORDS</p><h2>Wedding expenses</h2></div><span className="expense-count-badge">{summary.expenseCount} {summary.expenseCount === 1 ? "expense" : "expenses"}</span></div>
      {expenses.length === 0 ? <div className="wedding-tasks-empty"><span>✦</span><strong>Your expense list starts here</strong><p>Record venue, catering, travel, and other wedding costs as you confirm them.</p></div> : <ul className="expense-list">{expenses.map((expense) => {
        const category = EXPENSE_CATEGORIES.find((item) => item.value === expense.category)?.label ?? "Other";
        const status = expense.paymentStatus === "PAID" ? "Paid" : expense.paymentStatus === "PARTIALLY_PAID" ? "Partially paid" : "Unpaid";
        return <li className="expense-row" key={expense.id}><div className="expense-main-copy"><strong>{expense.description}</strong><span>{category}{expense.vendorName ? ` · ${expense.vendorName}` : ""}</span><small>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${expense.expenseDate}T00:00:00Z`))}</small>{expense.notes && <p>{expense.notes}</p>}</div><dl className="expense-amounts"><div><dt>Total</dt><dd>{formatAmount(expense.totalPayablePaise)}</dd></div><div><dt>Paid</dt><dd>{formatAmount(expense.amountPaidPaise)}</dd></div><div><dt>Pending</dt><dd>{formatAmount(expense.amountPendingPaise)}</dd></div></dl><span className={`expense-status ${expense.paymentStatus.toLowerCase()}`}>{status}</span><div className="expense-row-actions"><button type="button" onClick={() => edit(expense)}>Edit</button><button type="button" disabled={busyId === expense.id} onClick={() => void remove(expense)}>{busyId === expense.id ? "Removing…" : "Remove"}</button></div></li>;
      })}</ul>}
      {expenses.length > 0 && <div className="expense-load-more"><span>Showing {expenses.length} of {summary.expenseCount} expenses</span>{hasMore && <button className="admin-event-cta" type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Loading…" : "Load older expenses"}</button>}</div>}
    </section>
  </div>;
}
