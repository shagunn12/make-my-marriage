import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { createWeddingExpense, isValidExpenseDate, listWeddingExpenses, getWeddingExpenseSummary } from "@/lib/expenses/repository";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/expenses/types";

export const runtime = "nodejs";

async function getMember(slug: string) {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false as const, response: jsonError("Please sign in to view wedding expenses.", 401) };
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return { ok: false as const, response: jsonError("You don’t have access to these wedding expenses.", 404) };
  return { ok: true as const, user, membership };
}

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

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const access = await getMember(slug);
  if (!access.ok) return access.response;
  const search = new URL(request.url).searchParams;
  const offsetText = search.get("offset") ?? "0";
  const limitText = search.get("limit") ?? "50";
  if (!/^\d{1,7}$/.test(offsetText) || !/^\d{1,3}$/.test(limitText)) return jsonError("Choose a valid expense page.", 400);
  const offset = Number(offsetText);
  const limit = Number(limitText);
  if (offset > 1_000_000 || limit < 1 || limit > 100) return jsonError("Choose a valid expense page.", 400);
  try {
    const [page, summary] = await Promise.all([
      listWeddingExpenses(access.membership.weddingId, offset, limit),
      getWeddingExpenseSummary(access.membership.weddingId),
    ]);
    return Response.json({ ...page, summary }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding expenses could not be loaded.");
    return jsonError("We couldn’t load expenses right now.", 503);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug } = await params;
  const access = await getMember(slug);
  if (!access.ok) return access.response;
  const body = await readJsonObject(request);
  if (!body) return jsonError("Enter the expense details.", 400);
  const parsed = parseExpense(body);
  if (!("value" in parsed)) return jsonError(parsed.error, 400);
  try {
    const expense = await createWeddingExpense({ weddingId: access.membership.weddingId, userId: new ObjectId(access.user.id), ...parsed.value });
    const summary = await getWeddingExpenseSummary(access.membership.weddingId);
    return Response.json({ expense, summary }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding expense could not be created.");
    return jsonError("We couldn’t save this expense right now.", 503);
  }
}
