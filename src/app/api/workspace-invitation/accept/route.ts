import "server-only";

import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDatabase } from "@/lib/db/client";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Sign in or create an account to accept this invitation.", 401);
  const body = await readJsonObject(request);
  if (!body || typeof body.token !== "string" || body.token.length > 200) return jsonError("This invitation link is invalid.", 400);
  const tokenHash = createHash("sha256").update(body.token).digest("hex");
  const db = await getDatabase();
  const invitations = db.collection("accessInvitations");
  const invitation = await invitations.findOne({ tokenHash, status: "PENDING", expiresAt: { $gt: new Date() } });
  if (!invitation) return jsonError("This invitation has expired or has already been used.", 410);
  if (invitation.email !== user.email.toLowerCase()) return jsonError(`Sign in with ${invitation.email} to accept this invitation.`, 403);
  const memberships = db.collection("memberships");
  if (await memberships.findOne({ weddingId: invitation.weddingId, userId: new ObjectId(user.id), status: "ACTIVE" })) return jsonError("Your account already has access to this wedding.", 409);
  if (invitation.role === "ADMIN") {
    const existingAdmin = await memberships.findOne({ userId: new ObjectId(user.id), role: "ADMIN", status: "ACTIVE" });
    if (existingAdmin) return jsonError("This account already has an Admin wedding. One account can Admin only one wedding.", 409);
    const adminCount = await memberships.countDocuments({ weddingId: invitation.weddingId, role: "ADMIN", status: "ACTIVE" });
    if (adminCount >= 2) return jsonError("This wedding already has two Admins.", 409);
  }
  const wedding = await db.collection("weddings").findOne({ _id: invitation.weddingId, lifecycleState: "ACTIVE" }, { projection: { slug: 1 } });
  if (!wedding) return jsonError("This wedding workspace is no longer available.", 410);
  const now = new Date();
  const inserted = await memberships.insertOne({ weddingId: invitation.weddingId, userId: new ObjectId(user.id), role: invitation.role, status: "ACTIVE", grantedByUserId: invitation.invitedByUserId, grantedAt: now, revokedByUserId: null, revokedAt: null });
  const accepted = await invitations.updateOne({ _id: invitation._id, status: "PENDING", expiresAt: { $gt: now } }, { $set: { status: "ACCEPTED", acceptedAt: now, acceptedByUserId: new ObjectId(user.id) } });
  if (!accepted.modifiedCount) {
    await memberships.deleteOne({ _id: inserted.insertedId, userId: new ObjectId(user.id) });
    return jsonError("This invitation has already been used.", 409);
  }
  return Response.json({ ok: true, href: invitation.role === "ADMIN" ? `/workspace/${wedding.slug}/dashboard` : `/workspace/${wedding.slug}` }, { headers: { "Cache-Control": "no-store" } });
}
