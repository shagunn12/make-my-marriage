export const EXPENSE_CATEGORIES = [
  { value: "VENUE", label: "Venue" },
  { value: "CATERING", label: "Catering" },
  { value: "PHOTOGRAPHY_VIDEOGRAPHY", label: "Photography & videography" },
  { value: "DECORATIONS", label: "Decorations" },
  { value: "CLOTHING_JEWELLERY", label: "Clothing & jewellery" },
  { value: "TRAVEL_ACCOMMODATION", label: "Travel & accommodation" },
  { value: "ENTERTAINMENT", label: "Entertainment" },
  { value: "GIFTS", label: "Gifts" },
  { value: "OTHER", label: "Other" },
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["value"];
export type ExpensePaymentStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID";

export type WeddingExpense = {
  id: string;
  description: string;
  vendorName: string;
  category: ExpenseCategory;
  expenseDate: string;
  totalPayablePaise: number;
  amountPaidPaise: number;
  amountPendingPaise: number;
  paymentStatus: ExpensePaymentStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseSummary = {
  totalPayablePaise: number;
  totalPaidPaise: number;
  totalPendingPaise: number;
  expenseCount: number;
};

export function getExpensePaymentStatus(totalPayablePaise: number, amountPaidPaise: number): ExpensePaymentStatus {
  if (amountPaidPaise === 0) return "UNPAID";
  return amountPaidPaise >= totalPayablePaise ? "PAID" : "PARTIALLY_PAID";
}

export function summarizeExpenses(expenses: WeddingExpense[]): ExpenseSummary {
  return expenses.reduce<ExpenseSummary>((totals, expense) => ({
    totalPayablePaise: totals.totalPayablePaise + expense.totalPayablePaise,
    totalPaidPaise: totals.totalPaidPaise + expense.amountPaidPaise,
    totalPendingPaise: totals.totalPendingPaise + expense.amountPendingPaise,
    expenseCount: totals.expenseCount + 1,
  }), { totalPayablePaise: 0, totalPaidPaise: 0, totalPendingPaise: 0, expenseCount: 0 });
}
