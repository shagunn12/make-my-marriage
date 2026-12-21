import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { getWeddingExpenseSummary, isValidExpenseDate, removeWeddingExpense, updateWeddingExpense } from "@/lib/expenses/repository";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/expenses/types";

export const runtime = "nodejs";

function parseAmount(value: unknown): number | null {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [rupees, paise = ""] = value.trim().split(".");
  const amount = Number(rupees) * 100 + Number((paise + "00").slice(0, 2));
  return Number.isSafeInteger(amount) ? amount : null;
}

type ParsedExpense = { value: { description: string; vendorName: string; notes: string; expenseDate: string; category: ExpenseCategory; totalPayablePaise: number; amountPaidPaise: number } } | { error: string };

function parseExpense(body: Record<string, unknown>): ParsedExpense {
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const vendorName = typeof body.vendorName === "string" ? body.vendorName.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  const expenseDate = typeof body.expenseDate === "string" ? body.expenseDate : "";
  const category = body.category;
  const totalPayablePaise = parseAmount(body.totalPayable);
  const amountPaidPaise = parseAmount(body.amountPaid);
  if (description.length < 2 || description.length > 140) return { error: "Expense descriptions must be between 2 and 140 characters." };
  if (vendorName.length > 140 || notes.length > 1000) return { error: "Vendor and note details are too long." };
  if (typeof category !== "string" || !EXPENSE_CATEGORIES.some((item) => item.value === category)) return { error: "Choose a valid expense category." };
  if (!isValidExpenseDate(expenseDate)) return { error: "Enter a valid expense date." };
  if (totalPayablePaise === null || totalPayablePaise < 1) return { error: "Enter a payable amount greater than zero, with up to two decimal places." };
  if (amountPaidPaise === null || amountPaidPaise > totalPayablePaise) return { error: "The amount paid must be zero or less than the total payable." };
  return { value: { description, vendorName, notes, expenseDate, category: category as ExpenseCategory, totalPayablePaise, amountPaidPaise } };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; expenseId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, expenseId } = await params;
  if (!ObjectId.isValid(expenseId)) return jsonError("Expense not found.", 404);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to manage wedding expenses.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to these wedding expenses.", 404);
  const body = await readJsonObject(request);
  if (!body) return jsonError("Enter the expense changes.", 400);
  const parsed = parseExpense(body);
  if (!("value" in parsed)) return jsonError(parsed.error, 400);
  try {
    const expense = await updateWeddingExpense({ weddingId: membership.weddingId, expenseId: new ObjectId(expenseId), userId: new ObjectId(user.id), ...parsed.value });
    if (!expense) return jsonError("Expense not found.", 404);
    const summary = await getWeddingExpenseSummary(membership.weddingId);
    return Response.json({ expense, summary }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding expense could not be updated.");
    return jsonError("We couldn’t update this expense right now.", 503);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; expenseId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, expenseId } = await params;
  if (!ObjectId.isValid(expenseId)) return jsonError("Expense not found.", 404);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to manage wedding expenses.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to these wedding expenses.", 404);
  try {
    const deleted = await removeWeddingExpense(membership.weddingId, new ObjectId(expenseId));
    if (!deleted) return jsonError("Expense not found.", 404);
    const summary = await getWeddingExpenseSummary(membership.weddingId);
    return Response.json({ ok: true, summary }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding expense could not be removed.");
    return jsonError("We couldn’t remove this expense right now.", 503);
  }
}
