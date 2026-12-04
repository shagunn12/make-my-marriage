import "server-only";

import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/db/client";

export type WeddingEvent = {
  id: string;
  slug: string;
  name: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED" | "ARCHIVED";
  startAt: string | null;
  venueName: string;
  venueAddress: string;
  description: string;
};

type WeddingEventRecord = {
  weddingId: ObjectId;
  slug: string;
  name: string;
  status: WeddingEvent["status"];
  startAt: Date | null;
  venue: { name: string; address: string };
  description: string;
  createdByUserId: ObjectId;
  updatedByUserId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

let indexesReady: Promise<void> | undefined;

async function events(): Promise<Collection<WeddingEventRecord>> {
  const collection = (await getDatabase()).collection<WeddingEventRecord>("events");
  indexesReady ??= collection.createIndexes([
    { key: { weddingId: 1, slug: 1 }, name: "uq_events_wedding_slug", unique: true },
    { key: { weddingId: 1, status: 1, startAt: 1 }, name: "ix_events_wedding_status_start" },
  ]).then(() => undefined).catch((error: unknown) => {
    indexesReady = undefined;
    throw error;
  });
  await indexesReady;
  return collection;
}

function toWeddingEvent(record: WeddingEventRecord & { _id: ObjectId }): WeddingEvent {
  return {
    id: record._id.toHexString(),
    slug: record.slug,
    name: record.name,
    status: record.status,
    startAt: record.startAt?.toISOString() ?? null,
    venueName: record.venue.name,
    venueAddress: record.venue.address,
    description: record.description,
  };
}

export async function listWeddingEvents(weddingId: ObjectId): Promise<WeddingEvent[]> {
  const collection = await events();
  const records = await collection.find({ weddingId, status: { $nin: ["CANCELLED", "ARCHIVED"] } }).sort({ startAt: 1, createdAt: 1 }).toArray();
  return records.map(toWeddingEvent);
}

export async function listPublishedWeddingEvents(weddingId: ObjectId): Promise<WeddingEvent[]> {
  const collection = await events();
  const records = await collection.find({ weddingId, status: "PUBLISHED" }).sort({ startAt: 1, createdAt: 1 }).toArray();
  return records.map(toWeddingEvent);
}

export async function createWeddingEvent(input: {
  weddingId: ObjectId;
  userId: ObjectId;
  name: string;
  startAt: Date | null;
  venueName: string;
  venueAddress: string;
  description: string;
}): Promise<WeddingEvent> {
  const collection = await events();
  const baseSlug = input.name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "wedding-event";
  const record: WeddingEventRecord = {
    weddingId: input.weddingId,
    slug: `${baseSlug}-${new ObjectId().toHexString().slice(-6)}`,
    name: input.name,
    status: "DRAFT",
    startAt: input.startAt,
    venue: { name: input.venueName, address: input.venueAddress },
    description: input.description,
    createdByUserId: input.userId,
    updatedByUserId: input.userId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const result = await collection.insertOne(record);
  return toWeddingEvent({ ...record, _id: result.insertedId });
}

export async function updateWeddingEvent(input: {
  weddingId: ObjectId;
  eventId: ObjectId;
  userId: ObjectId;
  name: string;
  startAt: Date | null;
  venueName: string;
  venueAddress: string;
  description: string;
}): Promise<WeddingEvent | null> {
  const collection = await events();
  const result = await collection.findOneAndUpdate(
    { _id: input.eventId, weddingId: input.weddingId, status: { $nin: ["CANCELLED", "ARCHIVED"] } },
    { $set: {
      name: input.name,
      status: "DRAFT",
      startAt: input.startAt,
      venue: { name: input.venueName, address: input.venueAddress },
      description: input.description,
      updatedByUserId: input.userId,
      updatedAt: new Date(),
    } },
    { returnDocument: "after" },
  );
  return result ? toWeddingEvent(result as WeddingEventRecord & { _id: ObjectId }) : null;
}

export async function setWeddingEventPublication(input: {
  weddingId: ObjectId;
  eventId: ObjectId;
  userId: ObjectId;
  status: "DRAFT" | "PUBLISHED";
}): Promise<WeddingEvent | null> {
  const collection = await events();
  const result = await collection.findOneAndUpdate(
    { _id: input.eventId, weddingId: input.weddingId, status: { $nin: ["CANCELLED", "ARCHIVED"] } },
    { $set: { status: input.status, updatedByUserId: input.userId, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return result ? toWeddingEvent(result as WeddingEventRecord & { _id: ObjectId }) : null;
}

export async function archiveWeddingEvent(weddingId: ObjectId, eventId: ObjectId, userId: ObjectId): Promise<boolean> {
  const collection = await events();
  const result = await collection.updateOne(
    { _id: eventId, weddingId, status: { $nin: ["CANCELLED", "ARCHIVED"] } },
    { $set: { status: "ARCHIVED", updatedByUserId: userId, updatedAt: new Date() } },
  );
  return result.modifiedCount === 1;
}
