import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDatabase } from "@/lib/db/client";
import type { GalleryEvent, GalleryLinkSummary } from "@/lib/gallery/types";

type GalleryLinkRecord = { _id: ObjectId; weddingId: ObjectId; scopeType: "MAIN" | "EVENT"; eventId: ObjectId | null; tokenHash: string; status: "ACTIVE" | "REVOKED"; createdByUserId: ObjectId; createdAt: Date; revokedAt: Date | null; uploadWindowStartedAt?: Date; uploadCount?: number };
type PhotoRecord = { _id: ObjectId; weddingId: ObjectId; eventId: ObjectId; objectKey: string; contentType: string; sizeBytes: number; status: "ACTIVE" | "DELETED"; createdAt: Date; verifiedAt: Date; deletedAt?: Date; deletedByUserId?: ObjectId };
type UploadIntentRecord = { _id: ObjectId; galleryLinkId: ObjectId; weddingId: ObjectId; eventId: ObjectId; objectKey: string; contentType: string; sizeBytes: number; status: "PENDING" | "VERIFYING" | "COMPLETE" | "FAILED"; createdAt: Date; expiresAt: Date };
type PublishedEventRecord = { _id: ObjectId; weddingId: ObjectId; name: string; status: string; startAt: Date | null; venue: { name: string } };
type WeddingRecord = { _id: ObjectId; name?: string; couple?: { brideName?: string; groomName?: string }; lifecycleState?: string };

let indexesReady: Promise<void> | undefined;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

async function galleryDb() {
  const db = await getDatabase();
  indexesReady ??= Promise.all([
    db.collection<GalleryLinkRecord>("galleryLinks").createIndex({ tokenHash: 1 }, { unique: true, name: "uq_gallery_link_token_hash" }),
    db.collection<GalleryLinkRecord>("galleryLinks").createIndex({ weddingId: 1, scopeType: 1, eventId: 1 }, { unique: true, partialFilterExpression: { status: "ACTIVE" }, name: "uq_gallery_links_active_scope" }),
    db.collection<PhotoRecord>("photos").createIndex({ weddingId: 1, eventId: 1, status: 1, createdAt: -1, _id: -1 }, { name: "ix_photos_wedding_event_created" }),
    db.collection<PhotoRecord>("photos").createIndex({ weddingId: 1, objectKey: 1 }, { unique: true, name: "uq_photos_wedding_object" }),
    db.collection<UploadIntentRecord>("galleryUploadIntents").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_gallery_upload_intents" }),
  ]).then(() => undefined).catch((error: unknown) => { indexesReady = undefined; throw error; });
  await indexesReady;
  return db;
}

function toGalleryEvent(event: PublishedEventRecord): GalleryEvent {
  return { id: event._id.toHexString(), name: event.name, date: event.startAt?.toISOString() ?? null, venueName: event.venue?.name ?? "" };
}

export async function createGalleryLink(input: { weddingId: ObjectId; userId: ObjectId; scopeType: "MAIN" | "EVENT"; eventId: ObjectId | null }) {
  const db = await galleryDb();
  if (input.scopeType === "EVENT" && (!input.eventId || !await db.collection<PublishedEventRecord>("events").findOne({ _id: input.eventId, weddingId: input.weddingId, status: "PUBLISHED" }, { projection: { _id: 1 } }))) return { kind: "invalid-event" as const };
  const now = new Date();
  await db.collection<GalleryLinkRecord>("galleryLinks").updateMany({ weddingId: input.weddingId, scopeType: input.scopeType, eventId: input.eventId, status: "ACTIVE" }, { $set: { status: "REVOKED", revokedAt: now } });
  const token = randomBytes(32).toString("base64url");
  const record: GalleryLinkRecord = { _id: new ObjectId(), weddingId: input.weddingId, scopeType: input.scopeType, eventId: input.eventId, tokenHash: digest(token), status: "ACTIVE", createdByUserId: input.userId, createdAt: now, revokedAt: null };
  await db.collection<GalleryLinkRecord>("galleryLinks").insertOne(record);
  return { kind: "created" as const, token, link: { id: record._id.toHexString(), scopeType: input.scopeType, eventId: input.eventId?.toHexString() ?? null, createdAt: now.toISOString() } };
}

export async function listActiveGalleryLinks(weddingId: ObjectId): Promise<GalleryLinkSummary[]> {
  const db = await galleryDb();
  const records = await db.collection<GalleryLinkRecord>("galleryLinks").find({ weddingId, status: "ACTIVE" }).sort({ createdAt: -1 }).toArray();
  const eventIds = records.flatMap((link) => link.eventId ? [link.eventId] : []);
  const events = eventIds.length ? await db.collection<PublishedEventRecord>("events").find({ _id: { $in: eventIds }, weddingId }).toArray() : [];
  const names = new Map(events.map((event) => [event._id.toHexString(), event.name]));
  return records.map((record) => ({ id: record._id.toHexString(), scopeType: record.scopeType, eventId: record.eventId?.toHexString() ?? null, eventName: record.eventId ? names.get(record.eventId.toHexString()) ?? null : null, createdAt: record.createdAt.toISOString() }));
}

export async function revokeGalleryLink(weddingId: ObjectId, linkId: ObjectId) {
  const db = await galleryDb();
  const result = await db.collection<GalleryLinkRecord>("galleryLinks").updateOne({ _id: linkId, weddingId, status: "ACTIVE" }, { $set: { status: "REVOKED", revokedAt: new Date() } });
  return result.modifiedCount === 1;
}

export async function resolvePublicGalleryLink(token: string) {
  const db = await galleryDb();
  const link = await db.collection<GalleryLinkRecord>("galleryLinks").findOne({ tokenHash: digest(token), status: "ACTIVE" });
  if (!link || (link.scopeType === "EVENT" && !link.eventId)) return null;
  const eventFilter = link.scopeType === "EVENT" && link.eventId ? { _id: link.eventId } : {};
  const [wedding, events] = await Promise.all([
    db.collection<WeddingRecord>("weddings").findOne({ _id: link.weddingId, lifecycleState: "ACTIVE" }, { projection: { name: 1, couple: 1 } }),
    db.collection<PublishedEventRecord>("events").find({ weddingId: link.weddingId, status: "PUBLISHED", ...eventFilter }).sort({ startAt: 1, createdAt: 1 }).toArray(),
  ]);
  if (!wedding || !events.length) return null;
  return { id: link._id, weddingId: link.weddingId, scopeType: link.scopeType, selectedEventId: link.eventId?.toHexString() ?? null, weddingName: wedding.name ?? "Wedding celebration", brideName: wedding.couple?.brideName ?? "", groomName: wedding.couple?.groomName ?? "", events: events.map(toGalleryEvent) };
}

export async function listGalleryPhotos(weddingId: ObjectId, eventId: ObjectId | null, offset = 0, limit = 24) {
  const db = await galleryDb();
  const filter = { weddingId, status: "ACTIVE" as const, ...(eventId ? { eventId } : {}) };
  const records = await db.collection<PhotoRecord>("photos").find(filter).sort({ createdAt: -1, _id: -1 }).skip(offset).limit(limit + 1).toArray();
  const hasMore = records.length > limit;
  const page = hasMore ? records.slice(0, limit) : records;
  const eventIds = [...new Set(page.map((photo) => photo.eventId.toHexString()))].map((id) => new ObjectId(id));
  const events = eventIds.length ? await db.collection<PublishedEventRecord>("events").find({ _id: { $in: eventIds }, weddingId, status: "PUBLISHED" }).toArray() : [];
  const eventNames = new Map(events.map((event) => [event._id.toHexString(), event.name]));
  return { photos: page.flatMap((photo) => {
    const eventName = eventNames.get(photo.eventId.toHexString());
    return eventName ? [{ id: photo._id.toHexString(), eventId: photo.eventId.toHexString(), eventName, objectKey: photo.objectKey, contentType: photo.contentType, sizeBytes: photo.sizeBytes, createdAt: photo.createdAt.toISOString() }] : [];
  }), hasMore, nextOffset: offset + page.length };
}

export async function createGalleryUploadIntent(input: { galleryLinkId: ObjectId; weddingId: ObjectId; eventId: ObjectId; contentType: string; sizeBytes: number }) {
  const db = await galleryDb();
  const now = new Date();
  const windowStart = new Date(now.getTime() - 60 * 60_000);
  const links = db.collection<GalleryLinkRecord>("galleryLinks");
  await links.updateOne({ _id: input.galleryLinkId, status: "ACTIVE", $or: [{ uploadWindowStartedAt: { $exists: false } }, { uploadWindowStartedAt: { $lte: windowStart } }] }, { $set: { uploadWindowStartedAt: now, uploadCount: 0 } });
  const rateClaim = await links.updateOne({ _id: input.galleryLinkId, status: "ACTIVE", uploadWindowStartedAt: { $gte: windowStart }, $or: [{ uploadCount: { $lt: 60 } }, { uploadCount: { $exists: false } }] }, { $inc: { uploadCount: 1 } });
  if (!rateClaim.modifiedCount) {
    const stillActive = await links.findOne({ _id: input.galleryLinkId, status: "ACTIVE" }, { projection: { _id: 1 } });
    return stillActive ? { kind: "rate-limited" as const } : { kind: "revoked" as const };
  }
  const uploadId = new ObjectId();
  const objectKey = `weddings/${input.weddingId.toHexString()}/${input.eventId.toHexString()}/${randomUUID()}`;
  await db.collection<UploadIntentRecord>("galleryUploadIntents").insertOne({ _id: uploadId, galleryLinkId: input.galleryLinkId, weddingId: input.weddingId, eventId: input.eventId, objectKey, contentType: input.contentType, sizeBytes: input.sizeBytes, status: "PENDING", createdAt: now, expiresAt: new Date(now.getTime() + 15 * 60_000) });
  return { kind: "created" as const, uploadId: uploadId.toHexString(), objectKey };
}

export async function getGalleryUploadIntent(galleryLinkId: ObjectId, uploadId: ObjectId) {
  const db = await galleryDb();
  return db.collection<UploadIntentRecord>("galleryUploadIntents").findOne({ _id: uploadId, galleryLinkId, status: "PENDING", expiresAt: { $gt: new Date() } });
}

export async function activateGalleryUpload(input: { uploadId: ObjectId; galleryLinkId: ObjectId; userId?: ObjectId }) {
  const db = await galleryDb();
  const intents = db.collection<UploadIntentRecord>("galleryUploadIntents");
  const intent = await intents.findOneAndUpdate({ _id: input.uploadId, galleryLinkId: input.galleryLinkId, status: "PENDING", expiresAt: { $gt: new Date() } }, { $set: { status: "VERIFYING" } }, { returnDocument: "after" });
  if (!intent) return null;
  try {
    const record: PhotoRecord = { _id: new ObjectId(), weddingId: intent.weddingId, eventId: intent.eventId, objectKey: intent.objectKey, contentType: intent.contentType, sizeBytes: intent.sizeBytes, status: "ACTIVE", createdAt: new Date(), verifiedAt: new Date() };
    await db.collection<PhotoRecord>("photos").insertOne(record);
    await intents.updateOne({ _id: intent._id }, { $set: { status: "COMPLETE" } });
    return { id: record._id.toHexString(), weddingId: intent.weddingId, eventId: intent.eventId };
  } catch (error) {
    await intents.updateOne({ _id: intent._id, status: "VERIFYING" }, { $set: { status: "FAILED" } });
    throw error;
  }
}

export async function deleteWeddingPhoto(weddingId: ObjectId, photoId: ObjectId, userId: ObjectId) {
  const db = await galleryDb();
  const photo = await db.collection<PhotoRecord>("photos").findOne({ _id: photoId, weddingId, status: "ACTIVE" });
  if (!photo) return null;
  return { id: photo._id.toHexString(), objectKey: photo.objectKey, eventId: photo.eventId.toHexString(), deletedByUserId: userId };
}

export async function markWeddingPhotoDeleted(weddingId: ObjectId, photoId: ObjectId, userId: ObjectId) {
  const db = await galleryDb();
  const result = await db.collection<PhotoRecord>("photos").updateOne({ _id: photoId, weddingId, status: "ACTIVE" }, { $set: { status: "DELETED", deletedAt: new Date(), deletedByUserId: userId } });
  return result.modifiedCount === 1;
}
