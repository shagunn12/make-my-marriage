import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/db/client";

const SESSION_COOKIE = "mmm_session";
const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const COOKIE_MAX_AGE_SECONDS = SESSION_LIFETIME_MS / 1000;

type SessionRecord = {
  userId: ObjectId;
  sessionTokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  lastSeenAt?: Date;
};

export type AuthenticatedUser = {
  id: string;
  displayName: string;
  email: string;
};

export type ManagementMembership = {
  role: "ADMIN" | "MANAGER";
  weddingId: ObjectId;
  weddingName: string;
  weddingSlug: string;
  brideName: string;
  groomName: string;
  weddingDate: string;
  venueName: string;
  venueAddress: string;
};

function digest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function sessions(db: Awaited<ReturnType<typeof getDatabase>>): Collection<SessionRecord> {
  return db.collection<SessionRecord>("sessions");
}

export async function createSession(userId: ObjectId): Promise<void> {
  const db = await getDatabase();
  const collection = sessions(db);
  await Promise.all([
    collection.createIndex({ sessionTokenHash: 1 }, { name: "uq_sessions_token_hash", unique: true }),
    collection.createIndex({ expiresAt: 1 }, { name: "ttl_sessions_expires_at", expireAfterSeconds: 0 }),
  ]);

  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await collection.insertOne({
    userId,
    sessionTokenHash: digest(token),
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS),
    revokedAt: null,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDatabase();
    await sessions(db).updateOne(
      { sessionTokenHash: digest(token), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = await getDatabase();
  const session = await sessions(db).findOne({
    sessionTokenHash: digest(token),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;

  const user = await db.collection("users").findOne(
    { _id: session.userId, accountStatus: "ACTIVE" },
    { projection: { displayName: 1, email: 1 } },
  );
  if (!user || typeof user.displayName !== "string" || typeof user.email !== "string") return null;

  return { id: session.userId.toHexString(), displayName: user.displayName, email: user.email };
}

export async function listManagementMemberships(userId: string): Promise<ManagementMembership[]> {
  if (!ObjectId.isValid(userId)) return [];
  const db = await getDatabase();
  const activeMemberships = await db.collection("memberships").find({
    userId: new ObjectId(userId),
    status: "ACTIVE",
    role: { $in: ["ADMIN", "MANAGER"] },
  }).toArray();
  if (activeMemberships.length === 0) return [];

  const weddings = await db.collection("weddings").find({
    _id: { $in: activeMemberships.map((membership) => membership.weddingId) },
    lifecycleState: "ACTIVE",
  }, { projection: { name: 1, slug: 1, couple: 1, weddingDate: 1, venue: 1 } }).toArray();
  const weddingById = new Map(weddings.map((wedding) => [String(wedding._id), wedding]));

  return activeMemberships.flatMap((membership) => {
    const wedding = weddingById.get(String(membership.weddingId));
    if (!wedding || (membership.role !== "ADMIN" && membership.role !== "MANAGER")) return [];
    return [{
      weddingId: membership.weddingId as ObjectId,
      role: membership.role,
      weddingName: typeof wedding.name === "string" ? wedding.name : "Wedding workspace",
      weddingSlug: typeof wedding.slug === "string" ? wedding.slug : "",
      brideName: typeof wedding.couple?.brideName === "string" ? wedding.couple.brideName : "",
      groomName: typeof wedding.couple?.groomName === "string" ? wedding.couple.groomName : "",
      weddingDate: typeof wedding.weddingDate === "string" ? wedding.weddingDate : "",
      venueName: typeof wedding.venue?.name === "string" ? wedding.venue.name : "",
      venueAddress: typeof wedding.venue?.address === "string" ? wedding.venue.address : "",
    }];
  });
}

export async function getManagementMembership(userId: string, weddingSlug: string): Promise<ManagementMembership | null> {
  if (!ObjectId.isValid(userId) || !weddingSlug) return null;
  const db = await getDatabase();
  const wedding = await db.collection("weddings").findOne({ slug: weddingSlug, lifecycleState: "ACTIVE" }, { projection: { _id: 1 } });
  if (!wedding?._id) return null;

  const membership = await db.collection("memberships").findOne({
    weddingId: wedding._id,
    userId: new ObjectId(userId),
    status: "ACTIVE",
    role: { $in: ["ADMIN", "MANAGER"] },
  }, { projection: { role: 1, weddingId: 1 } });

  if (!membership || (membership.role !== "ADMIN" && membership.role !== "MANAGER")) return null;
  const details = await db.collection("weddings").findOne({
    _id: membership.weddingId,
    lifecycleState: "ACTIVE",
  }, { projection: { name: 1, slug: 1, couple: 1, weddingDate: 1, venue: 1 } });
  if (!details) return null;

  return {
    weddingId: membership.weddingId as ObjectId,
    role: membership.role,
    weddingName: typeof details.name === "string" ? details.name : "Wedding workspace",
    weddingSlug: typeof details.slug === "string" ? details.slug : "",
    brideName: typeof details.couple?.brideName === "string" ? details.couple.brideName : "",
    groomName: typeof details.couple?.groomName === "string" ? details.couple.groomName : "",
    weddingDate: typeof details.weddingDate === "string" ? details.weddingDate : "",
    venueName: typeof details.venue?.name === "string" ? details.venue.name : "",
    venueAddress: typeof details.venue?.address === "string" ? details.venue.address : "",
  };
}

export const authCookieName = SESSION_COOKIE;
