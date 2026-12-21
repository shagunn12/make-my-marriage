import "server-only";

import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/db/client";
import { getExpensePaymentStatus, type ExpenseCategory, type ExpenseSummary, type WeddingExpense } from "@/lib/expenses/types";

type WeddingExpenseRecord = {
  weddingId: ObjectId;
  description: string;
  vendorName: string;
  category: ExpenseCategory;
  expenseDate: string;
  totalPayablePaise: number;
  amountPaidPaise: number;
  notes: string;
  createdByUserId: ObjectId;
  updatedByUserId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

let indexesReady: Promise<void> | undefined;

async function expensesCollection(): Promise<Collection<WeddingExpenseRecord>> {
  const collection = (await getDatabase()).collection<WeddingExpenseRecord>("expenses");
  indexesReady ??= collection.createIndex(
    { weddingId: 1, expenseDate: -1, createdAt: -1 },
    { name: "ix_expenses_wedding_date_created" },
  ).then(() => undefined).catch((error: unknown) => {
    indexesReady = undefined;
    throw error;
  });
  await indexesReady;
  return collection;
}

function toWeddingExpense(record: WeddingExpenseRecord & { _id: ObjectId }): WeddingExpense {
  const amountPendingPaise = record.totalPayablePaise - record.amountPaidPaise;
  return {
    id: record._id.toHexString(),
    description: record.description,
    vendorName: record.vendorName,
    category: record.category,
    expenseDate: record.expenseDate,
    totalPayablePaise: record.totalPayablePaise,
    amountPaidPaise: record.amountPaidPaise,
    amountPendingPaise,
    paymentStatus: getExpensePaymentStatus(record.totalPayablePaise, record.amountPaidPaise),
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function isValidExpenseDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export async function listWeddingExpenses(weddingId: ObjectId, offset = 0, limit = 50): Promise<{ expenses: WeddingExpense[]; hasMore: boolean; nextOffset: number }> {
  const collection = await expensesCollection();
  const records = await collection.find({ weddingId }).sort({ expenseDate: -1, createdAt: -1, _id: -1 }).skip(offset).limit(limit + 1).toArray();
  const hasMore = records.length > limit;
  const page = hasMore ? records.slice(0, limit) : records;
  return { expenses: page.map(toWeddingExpense), hasMore, nextOffset: offset + page.length };
}

export async function getWeddingExpenseSummary(weddingId: ObjectId): Promise<ExpenseSummary> {
  const collection = await expensesCollection();
  const [result] = await collection.aggregate<{
    totalPayablePaise: number;
    totalPaidPaise: number;
    expenseCount: number;
  }>([
    { $match: { weddingId } },
    { $group: {
      _id: null,
      totalPayablePaise: { $sum: "$totalPayablePaise" },
      totalPaidPaise: { $sum: "$amountPaidPaise" },
      expenseCount: { $sum: 1 },
    } },
  ]).toArray();
  const totalPayablePaise = result?.totalPayablePaise ?? 0;
  const totalPaidPaise = result?.totalPaidPaise ?? 0;
  return {
    totalPayablePaise,
    totalPaidPaise,
    totalPendingPaise: totalPayablePaise - totalPaidPaise,
    expenseCount: result?.expenseCount ?? 0,
  };
}

export async function createWeddingExpense(input: {
  weddingId: ObjectId;
  userId: ObjectId;
  description: string;
  vendorName: string;
  category: ExpenseCategory;
  expenseDate: string;
  totalPayablePaise: number;
  amountPaidPaise: number;
  notes: string;
}): Promise<WeddingExpense> {
  const collection = await expensesCollection();
  const now = new Date();
  const record: WeddingExpenseRecord = {
    weddingId: input.weddingId,
    description: input.description,
    vendorName: input.vendorName,
    category: input.category,
    expenseDate: input.expenseDate,
    totalPayablePaise: input.totalPayablePaise,
    amountPaidPaise: input.amountPaidPaise,
    notes: input.notes,
    createdByUserId: input.userId,
    updatedByUserId: input.userId,
    createdAt: now,
    updatedAt: now,
  };
  const result = await collection.insertOne(record);
  return toWeddingExpense({ ...record, _id: result.insertedId });
}

export async function updateWeddingExpense(input: {
  weddingId: ObjectId;
  expenseId: ObjectId;
  userId: ObjectId;
  description: string;
  vendorName: string;
  category: ExpenseCategory;
  expenseDate: string;
  totalPayablePaise: number;
  amountPaidPaise: number;
  notes: string;
}): Promise<WeddingExpense | null> {
  const collection = await expensesCollection();
  const result = await collection.findOneAndUpdate(
    { _id: input.expenseId, weddingId: input.weddingId },
    { $set: {
      description: input.description,
      vendorName: input.vendorName,
      category: input.category,
      expenseDate: input.expenseDate,
      totalPayablePaise: input.totalPayablePaise,
      amountPaidPaise: input.amountPaidPaise,
      notes: input.notes,
      updatedByUserId: input.userId,
      updatedAt: new Date(),
    } },
    { returnDocument: "after" },
  );
  return result ? toWeddingExpense(result as WeddingExpenseRecord & { _id: ObjectId }) : null;
}

export async function removeWeddingExpense(weddingId: ObjectId, expenseId: ObjectId): Promise<boolean> {
  const collection = await expensesCollection();
  const result = await collection.deleteOne({ _id: expenseId, weddingId });
  return result.deletedCount === 1;
}
