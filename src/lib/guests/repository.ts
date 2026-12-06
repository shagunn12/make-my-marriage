import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDatabase } from "@/lib/db/client";

type InviteStatus = "NOT_SENT" | "SENT" | "FAILED";
type RsvpStatus = "PENDING" | "ATTENDING" | "DECLINED";
type GuestRecord = {
  _id: ObjectId;
  weddingId: ObjectId;
  name: string;
  email: string;
  normalizedEmail: string;
  partySize: number;
  status: "ACTIVE" | "REMOVED";
  invitationStatus: InviteStatus;
  createdByUserId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
  lastInvitationAttemptAt?: Date;
  lastInvitationSentAt?: Date;
};
type AssignmentRecord = {
  weddingId: ObjectId;
  guestId: ObjectId;
  eventId: ObjectId;
  state: "ACTIVE" | "REVOKED";
  rsvpStatus: RsvpStatus;
  attendanceCount: number | null;
  respondedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
type GuestTokenRecord = { weddingId: ObjectId; guestId: ObjectId; tokenHash: string; createdAt: Date; expiresAt: Date | null; revokedAt: Date | null };
type EventRecord = { _id: ObjectId; weddingId: ObjectId; name: string; status: string; startAt: Date | null; venue: { name: string; address: string }; description: string };
type WeddingRecord = { _id: ObjectId; name?: string; couple?: { brideName?: string; groomName?: string }; weddingDate?: string; venue?: { name?: string; address?: string } };

let indexesReady: Promise<void> | undefined;

async function database() {
  const db = await getDatabase();
  indexesReady ??= Promise.all([
    db.collection<GuestRecord>("guests").createIndex({ weddingId: 1, normalizedEmail: 1 }, { unique: true, name: "uq_guests_wedding_email" }),
    db.collection<AssignmentRecord>("eventInvitations").createIndex({ weddingId: 1, guestId: 1, eventId: 1 }, { unique: true, name: "uq_guest_event_invitation" }),
    db.collection<GuestTokenRecord>("guestAccessTokens").createIndex({ tokenHash: 1 }, { unique: true, name: "uq_guest_token_hash" }),
    db.collection<GuestTokenRecord>("guestAccessTokens").createIndex({ weddingId: 1, guestId: 1, revokedAt: 1 }, { name: "ix_guest_token_guest" }),
    db.collection<AssignmentRecord>("eventInvitations").createIndex({ weddingId: 1, eventId: 1, rsvpStatus: 1 }, { name: "ix_event_guest_rsvp" }),
  ]).then(() => undefined).catch((error: unknown) => { indexesReady = undefined; throw error; });
  await indexesReady;
  return db;
}

const tokenDigest = (token: string) => createHash("sha256").update(token).digest("hex");
const publishedEvents = { status: "PUBLISHED" };

export type WeddingGuest = {
  id: string;
  name: string;
  email: string;
  partySize: number;
  invitationStatus: InviteStatus;
  events: Array<{ id: string; name: string; rsvpStatus: RsvpStatus; attendanceCount: number | null }>;
};

export async function listWeddingGuests(weddingId: ObjectId): Promise<WeddingGuest[]> {
  const db = await database();
  const guests = await db.collection<GuestRecord>("guests").find({ weddingId, status: "ACTIVE" }).sort({ name: 1 }).toArray();
  if (!guests.length) return [];
  const guestIds = guests.map((guest) => guest._id);
  const [assignments, events] = await Promise.all([
    db.collection<AssignmentRecord>("eventInvitations").find({ weddingId, guestId: { $in: guestIds }, state: "ACTIVE" }).toArray(),
    db.collection<EventRecord>("events").find({ weddingId, ...publishedEvents }).toArray(),
  ]);
  const eventById = new Map(events.map((event) => [String(event._id), event]));
  return guests.map((guest) => ({
    id: guest._id.toHexString(), name: guest.name, email: guest.email, partySize: guest.partySize, invitationStatus: guest.invitationStatus,
    events: assignments.filter((assignment) => assignment.guestId.equals(guest._id)).flatMap((assignment) => {
      const event = eventById.get(String(assignment.eventId));
      return event ? [{ id: event._id.toHexString(), name: event.name, rsvpStatus: assignment.rsvpStatus, attendanceCount: assignment.attendanceCount }] : [];
    }),
  }));
}

export async function createWeddingGuest(input: { weddingId: ObjectId; creatorId: ObjectId; name: string; email: string; partySize: number; eventIds: ObjectId[] }) {
  const db = await database();
  const selectedEvents = await db.collection<EventRecord>("events").find({ _id: { $in: input.eventIds }, weddingId: input.weddingId, ...publishedEvents }).toArray();
  if (selectedEvents.length !== input.eventIds.length) return { kind: "invalid-events" as const };
  const guestId = new ObjectId();
  const now = new Date();
  const record: GuestRecord = {
    _id: guestId, weddingId: input.weddingId, name: input.name, email: input.email, normalizedEmail: input.email.toLowerCase(),
    partySize: input.partySize, status: "ACTIVE", invitationStatus: "NOT_SENT", createdByUserId: input.creatorId, createdAt: now, updatedAt: now,
  };
  try {
    await db.collection<GuestRecord>("guests").insertOne(record);
    await db.collection<AssignmentRecord>("eventInvitations").insertMany(input.eventIds.map((eventId) => ({
      weddingId: input.weddingId, guestId, eventId, state: "ACTIVE", rsvpStatus: "PENDING", attendanceCount: null, respondedAt: null, createdAt: now, updatedAt: now,
    })));
  } catch (error) {
    await Promise.all([
      db.collection<GuestRecord>("guests").deleteOne({ _id: guestId, weddingId: input.weddingId }),
      db.collection<AssignmentRecord>("eventInvitations").deleteMany({ weddingId: input.weddingId, guestId }),
    ]);
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return { kind: "duplicate" as const };
    throw error;
  }
  return { kind: "created" as const, guest: { id: guestId.toHexString(), name: input.name, email: input.email, partySize: input.partySize, invitationStatus: "NOT_SENT" as const, events: selectedEvents.map((event) => ({ id: event._id.toHexString(), name: event.name, rsvpStatus: "PENDING" as const, attendanceCount: null })) } };
}

export async function prepareGuestInvitationSend(weddingId: ObjectId, guestId: ObjectId) {
  const db = await database();
  const existing = await db.collection<GuestRecord>("guests").findOne({ _id: guestId, weddingId, status: "ACTIVE" }, { projection: { _id: 1 } });
  if (!existing) return { kind: "not-found" as const };
  const assignments = await db.collection<AssignmentRecord>("eventInvitations").find({ weddingId, guestId, state: "ACTIVE" }).toArray();
  const eventIds = assignments.map((assignment) => assignment.eventId);
  const events = await db.collection<EventRecord>("events").find({ _id: { $in: eventIds }, weddingId, ...publishedEvents }).sort({ startAt: 1 }).toArray();
  if (events.length === 0) return { kind: "no-events" as const };
  const now = new Date();
  const claim = await db.collection<GuestRecord>("guests").findOneAndUpdate(
    { _id: guestId, weddingId, status: "ACTIVE", $or: [{ lastInvitationAttemptAt: { $exists: false } }, { lastInvitationAttemptAt: { $lt: new Date(now.getTime() - 60_000) } }] },
    { $set: { lastInvitationAttemptAt: now, updatedAt: now } },
    { returnDocument: "after" },
  );
  if (!claim) return { kind: "rate-limited" as const };
  const wedding = await db.collection<WeddingRecord>("weddings").findOne({ _id: weddingId, lifecycleState: "ACTIVE" }, { projection: { name: 1, couple: 1, weddingDate: 1 } });
  if (!wedding) return { kind: "not-found" as const };

  const token = randomBytes(32).toString("base64url");
  await db.collection<GuestTokenRecord>("guestAccessTokens").updateMany({ weddingId, guestId, revokedAt: null }, { $set: { revokedAt: now } });
  await db.collection<GuestTokenRecord>("guestAccessTokens").insertOne({ weddingId, guestId, tokenHash: tokenDigest(token), createdAt: now, expiresAt: null, revokedAt: null });
  return {
    kind: "ready" as const,
    idempotencyKey: `guest-invitation/${weddingId.toHexString()}/${guestId.toHexString()}/${now.getTime()}`,
    token,
    guest: { id: claim._id.toHexString(), name: claim.name, email: claim.email, partySize: claim.partySize },
    wedding: { name: wedding.name ?? "Wedding celebration", brideName: wedding.couple?.brideName ?? "", groomName: wedding.couple?.groomName ?? "", weddingDate: wedding.weddingDate ?? "" },
    events: events.map((event) => ({ name: event.name, startAt: event.startAt?.toISOString() ?? null, venueName: event.venue.name, venueAddress: event.venue.address })),
  };
}

export async function setGuestInvitationStatus(weddingId: ObjectId, guestId: ObjectId, status: InviteStatus) {
  const db = await database();
  const now = new Date();
  await db.collection<GuestRecord>("guests").updateOne(
    { _id: guestId, weddingId, status: "ACTIVE" },
    {
      $set: { invitationStatus: status, updatedAt: now, ...(status === "SENT" ? { lastInvitationSentAt: now } : {}) },
      ...(status === "FAILED" ? { $unset: { lastInvitationAttemptAt: "" } } : {}),
    },
  );
}

export async function removeWeddingGuest(weddingId: ObjectId, guestId: ObjectId) {
  const db = await database();
  const now = new Date();
  const result = await db.collection<GuestRecord>("guests").updateOne({ _id: guestId, weddingId, status: "ACTIVE" }, { $set: { status: "REMOVED", updatedAt: now } });
  if (!result.modifiedCount) return false;
  await Promise.all([
    db.collection<GuestTokenRecord>("guestAccessTokens").updateMany({ weddingId, guestId, revokedAt: null }, { $set: { revokedAt: now } }),
    db.collection<AssignmentRecord>("eventInvitations").updateMany({ weddingId, guestId, state: "ACTIVE" }, { $set: { state: "REVOKED", updatedAt: now } }),
  ]);
  return true;
}

export async function resolveGuestInvitation(token: string) {
  const db = await database();
  const access = await db.collection<GuestTokenRecord>("guestAccessTokens").findOne({ tokenHash: tokenDigest(token), revokedAt: null, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });
  if (!access) return null;
  const [guest, wedding, assignments] = await Promise.all([
    db.collection<GuestRecord>("guests").findOne({ _id: access.guestId, weddingId: access.weddingId, status: "ACTIVE" }),
    db.collection<WeddingRecord>("weddings").findOne({ _id: access.weddingId, lifecycleState: "ACTIVE" }, { projection: { name: 1, couple: 1, weddingDate: 1, venue: 1 } }),
    db.collection<AssignmentRecord>("eventInvitations").find({ weddingId: access.weddingId, guestId: access.guestId, state: "ACTIVE" }).toArray(),
  ]);
  if (!guest || !wedding) return null;
  const events = await db.collection<EventRecord>("events").find({ _id: { $in: assignments.map((assignment) => assignment.eventId) }, weddingId: access.weddingId, ...publishedEvents }).sort({ startAt: 1 }).toArray();
  const assignmentByEvent = new Map(assignments.map((assignment) => [String(assignment.eventId), assignment]));
  return {
    guest: { id: guest._id.toHexString(), name: guest.name, partySize: guest.partySize },
    wedding: { name: wedding.name ?? "Wedding celebration", brideName: wedding.couple?.brideName ?? "", groomName: wedding.couple?.groomName ?? "", weddingDate: wedding.weddingDate ?? "", venueName: wedding.venue?.name ?? "", venueAddress: wedding.venue?.address ?? "" },
    events: events.map((event) => { const assignment = assignmentByEvent.get(String(event._id)); return { id: event._id.toHexString(), name: event.name, startAt: event.startAt?.toISOString() ?? null, venueName: event.venue.name, venueAddress: event.venue.address, description: event.description, rsvpStatus: assignment?.rsvpStatus ?? "PENDING", attendanceCount: assignment?.attendanceCount ?? null }; }),
  };
}

export async function updateGuestRsvp(input: { token: string; eventId: ObjectId; status: "ATTENDING" | "DECLINED"; attendanceCount: number }) {
  const db = await database();
  const access = await db.collection<GuestTokenRecord>("guestAccessTokens").findOne({ tokenHash: tokenDigest(input.token), revokedAt: null, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });
  if (!access) return "invalid-link" as const;
  const [guest, event] = await Promise.all([
    db.collection<GuestRecord>("guests").findOne({ _id: access.guestId, weddingId: access.weddingId, status: "ACTIVE" }),
    db.collection<EventRecord>("events").findOne({ _id: input.eventId, weddingId: access.weddingId, ...publishedEvents }, { projection: { _id: 1 } }),
  ]);
  if (!guest || !event) return "invalid-link" as const;
  if (input.attendanceCount > guest.partySize || (input.status === "ATTENDING" && input.attendanceCount < 1) || (input.status === "DECLINED" && input.attendanceCount !== 0)) return "invalid-count" as const;
  const result = await db.collection<AssignmentRecord>("eventInvitations").updateOne(
    { weddingId: access.weddingId, guestId: access.guestId, eventId: input.eventId, state: "ACTIVE" },
    { $set: { rsvpStatus: input.status, attendanceCount: input.attendanceCount, respondedAt: new Date(), updatedAt: new Date() } },
  );
  return result.matchedCount ? "updated" as const : "event-not-invited" as const;
}

export async function getGuestSummary(weddingId: ObjectId) {
  const db = await database();
  const [guests, events] = await Promise.all([
    db.collection<GuestRecord>("guests").find({ weddingId, status: "ACTIVE" }, { projection: { invitationStatus: 1 } }).toArray(),
    db.collection<EventRecord>("events").find({ weddingId, ...publishedEvents }, { projection: { _id: 1 } }).toArray(),
  ]);
  const assignments = events.length ? await db.collection<AssignmentRecord>("eventInvitations").find({ weddingId, eventId: { $in: events.map((event) => event._id) }, state: "ACTIVE" }, { projection: { rsvpStatus: 1, attendanceCount: 1 } }).toArray() : [];
  return {
    invited: guests.filter((guest) => guest.invitationStatus === "SENT").length,
    total: guests.length,
    replies: assignments.filter((assignment) => assignment.rsvpStatus !== "PENDING").length,
    totalEventInvitations: assignments.length,
    confirmed: assignments.filter((assignment) => assignment.rsvpStatus === "ATTENDING").reduce((sum, assignment) => sum + (assignment.attendanceCount ?? 0), 0),
  };
}
