import "server-only";

import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/db/client";

export type TaskStatus = "OPEN" | "COMPLETED";

export type WeddingTask = {
  id: string;
  title: string;
  dueDate: string | null;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
};

function sortTasks(tasks: WeddingTask[]): WeddingTask[] {
  return tasks.sort((a, b) => {
    if (a.status !== b.status) return a.status === "OPEN" ? -1 : 1;
    if (a.dueDate === null) return b.dueDate === null ? b.createdAt.localeCompare(a.createdAt) : 1;
    if (b.dueDate === null) return -1;
    return a.dueDate.localeCompare(b.dueDate) || b.createdAt.localeCompare(a.createdAt);
  });
}

type WeddingTaskRecord = {
  weddingId: ObjectId;
  title: string;
  dueDate: string | null;
  status: TaskStatus;
  createdByUserId: ObjectId;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

let taskIndexesReady: Promise<void> | undefined;

async function tasksCollection(): Promise<Collection<WeddingTaskRecord>> {
  const db = await getDatabase();
  const collection = db.collection<WeddingTaskRecord>("tasks");
  taskIndexesReady ??= collection.createIndex(
    { weddingId: 1, status: 1, dueDate: 1, createdAt: -1 },
    { name: "ix_tasks_wedding_status_due_created" },
  ).then(() => undefined).catch((error: unknown) => {
    taskIndexesReady = undefined;
    throw error;
  });
  await taskIndexesReady;
  return collection;
}

function toWeddingTask(task: WeddingTaskRecord & { _id: ObjectId }): WeddingTask {
  return {
    id: task._id.toHexString(),
    title: task.title,
    dueDate: task.dueDate,
    status: task.status,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export function isValidTaskDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export async function listWeddingTasks(weddingId: ObjectId): Promise<WeddingTask[]> {
  const collection = await tasksCollection();
  const records = await collection.find({ weddingId }).sort({ status: 1, dueDate: 1, createdAt: -1 }).toArray();
  return sortTasks(records.map(toWeddingTask));
}

export async function insertWeddingTask(input: {
  weddingId: ObjectId;
  createdByUserId: ObjectId;
  title: string;
  dueDate: string | null;
}): Promise<WeddingTask> {
  const collection = await tasksCollection();
  const now = new Date();
  const record: WeddingTaskRecord = {
    weddingId: input.weddingId,
    title: input.title,
    dueDate: input.dueDate,
    status: "OPEN",
    createdByUserId: input.createdByUserId,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  const result = await collection.insertOne(record);
  return toWeddingTask({ ...record, _id: result.insertedId });
}

export async function updateWeddingTask(
  weddingId: ObjectId,
  taskId: ObjectId,
  changes: { title?: string; dueDate?: string | null; status?: TaskStatus },
): Promise<boolean> {
  const collection = await tasksCollection();
  const $set: Partial<WeddingTaskRecord> = { updatedAt: new Date() };
  if (changes.title !== undefined) $set.title = changes.title;
  if (changes.dueDate !== undefined) $set.dueDate = changes.dueDate;
  if (changes.status !== undefined) {
    $set.status = changes.status;
    $set.completedAt = changes.status === "COMPLETED" ? new Date() : null;
  }
  const result = await collection.updateOne({ _id: taskId, weddingId }, { $set });
  return result.matchedCount === 1;
}

export async function removeWeddingTask(weddingId: ObjectId, taskId: ObjectId): Promise<boolean> {
  const collection = await tasksCollection();
  const result = await collection.deleteOne({ _id: taskId, weddingId });
  return result.deletedCount === 1;
}
