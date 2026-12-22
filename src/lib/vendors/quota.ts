import "server-only";

import type { Collection } from "mongodb";
import { getDatabase } from "@/lib/db/client";

type VendorQuotaRecord = { _id: string; count: number; expiresAt: Date };
export type VendorQuotaResult = "allowed" | "user" | "wedding" | "app";

const USER_LIMIT_PER_HOUR = 8;
const WEDDING_LIMIT_PER_DAY = 30;
const APP_LIMIT_PER_DAY = 80;
const CLEANUP_GRACE_MS = 24 * 60 * 60 * 1000;

let indexReady: Promise<void> | undefined;

async function quotaRecords(): Promise<Collection<VendorQuotaRecord>> {
  const collection = (await getDatabase()).collection<VendorQuotaRecord>("vendorSearchQuota");
  indexReady ??= collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_vendor_search_quota" }).then(() => undefined).catch((error: unknown) => {
    indexReady = undefined;
    throw error;
  });
  await indexReady;
  return collection;
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

async function claim(collection: Collection<VendorQuotaRecord>, id: string, limit: number, expiresAt: Date): Promise<boolean> {
  try {
    await collection.insertOne({ _id: id, count: 1, expiresAt });
    return true;
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
  }

  const result = await collection.updateOne({ _id: id, count: { $lt: limit } }, { $inc: { count: 1 } });
  return result.modifiedCount === 1;
}

async function release(collection: Collection<VendorQuotaRecord>, id: string): Promise<void> {
  await collection.updateOne({ _id: id, count: { $gt: 0 } }, { $inc: { count: -1 } });
}

function nextHour(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours() + 1));
}

function nextDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

export async function claimVendorSearchQuota(userId: string, weddingId: string): Promise<VendorQuotaResult> {
  const collection = await quotaRecords();
  const now = new Date();
  const hourEnd = nextHour(now);
  const dayEnd = nextDay(now);
  const hourKey = hourEnd.toISOString().slice(0, 13);
  const dayKey = dayEnd.toISOString().slice(0, 10);
  const userKey = `user:${userId}:hour:${hourKey}`;
  const weddingKey = `wedding:${weddingId}:day:${dayKey}`;
  const appKey = `app:day:${dayKey}`;

  if (!await claim(collection, userKey, USER_LIMIT_PER_HOUR, new Date(hourEnd.getTime() + CLEANUP_GRACE_MS))) return "user";
  if (!await claim(collection, weddingKey, WEDDING_LIMIT_PER_DAY, new Date(dayEnd.getTime() + CLEANUP_GRACE_MS))) {
    await release(collection, userKey);
    return "wedding";
  }
  if (!await claim(collection, appKey, APP_LIMIT_PER_DAY, new Date(dayEnd.getTime() + CLEANUP_GRACE_MS))) {
    await release(collection, weddingKey);
    await release(collection, userKey);
    return "app";
  }
  return "allowed";
}
