import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDatabase } from "@/lib/db/client";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { sendAccessInvitation } from "@/lib/email/access-invitation";

export const runtime = "nodejs";
const tokenHash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in.", 401);
  const { slug } = await params;
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") return jsonError("Only wedding Admins can manage access.", 403);
  const db = await getDatabase();
  const [invitations, activeManagers] = await Promise.all([
    db.collection("accessInvitations").find({ weddingId: membership.weddingId, status: "PENDING", expiresAt: { $gt: new Date() } }, { projection: { email: 1, role: 1, createdAt: 1, expiresAt: 1 } }).sort({ createdAt: -1 }).limit(30).toArray(),
    db.collection("memberships").aggregate([
      { $match: { weddingId: membership.weddingId, role: "MANAGER", status: "ACTIVE" } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $project: { id: { $toString: "$_id" }, displayName: "$user.displayName", email: "$user.email" } },
    ]).toArray(),
  ]);
  return Response.json({ invitations: invitations.map((invite) => ({ email: invite.email, role: invite.role, createdAt: invite.createdAt, expiresAt: invite.expiresAt })), managers: activeManagers }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in.", 401);
  const { slug } = await params;
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") return jsonError("Only wedding Admins can invite people.", 403);
  const body = await readJsonObject(request);
  if (!body || typeof body.email !== "string" || (body.role !== "ADMIN" && body.role !== "MANAGER")) return jsonError("Enter an email and choose an invitation role.", 400);
  const email = body.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email === user.email.toLowerCase()) return jsonError("Enter a valid email other than your own.", 400);
  const baseUrl = process.env.APP_URL;
  if (!baseUrl) return jsonError("The app URL is not configured.", 503);
  const db = await getDatabase();
  const users = db.collection("users");
  const invitedUser = await users.findOne({ normalizedEmail: email }, { projection: { _id: 1 } });
  if (invitedUser && await db.collection("memberships").findOne({ weddingId: membership.weddingId, userId: invitedUser._id, status: "ACTIVE" })) return jsonError("This person already has access to this wedding.", 409);
  const invites = db.collection("accessInvitations");
  const role = body.role;
  const rolePending = await invites.countDocuments({ weddingId: membership.weddingId, role, status: "PENDING", expiresAt: { $gt: new Date() } });
  if (role === "ADMIN") {
    const activeAdmins = await db.collection("memberships").countDocuments({ weddingId: membership.weddingId, role: "ADMIN", status: "ACTIVE" });
    if (activeAdmins + rolePending >= 2) return jsonError("This wedding already has two Admins or a pending partner invitation.", 409);
  }
  const now = new Date();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  await invites.updateMany({ weddingId: membership.weddingId, email, role, status: "PENDING" }, { $set: { status: "REVOKED", revokedAt: now } });
  await invites.insertOne({ weddingId: membership.weddingId, email, role, tokenHash: tokenHash(token), invitedByUserId: new ObjectId(user.id), status: "PENDING", createdAt: now, expiresAt, acceptedAt: null, revokedAt: null });
  const invitationUrl = new URL(`/workspace-invitation/${token}`, baseUrl).toString();
  let emailSent = false;
  if (new URL(baseUrl).protocol === "https:") {
    try {
      emailSent = await sendAccessInvitation({ to: email, inviter: user.displayName, couple: `${membership.brideName} & ${membership.groomName}`, role, url: invitationUrl, idempotencyKey: `access-${tokenHash(token)}` });
    } catch {
      console.error("Workspace access invitation email failed.");
    }
  }
  return Response.json({ invitationUrl, emailSent, localPreview: new URL(baseUrl).protocol !== "https:", expiresAt }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in.", 401);
  const { slug } = await params;
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") return jsonError("Only wedding Admins can manage access.", 403);
  const body = await readJsonObject(request);
  if (!body) return jsonError("Choose the access to remove.", 400);
  const db = await getDatabase();
  if (typeof body.userId === "string" && body.role === "MANAGER" && ObjectId.isValid(body.userId)) {
    const result = await db.collection("memberships").updateOne({ weddingId: membership.weddingId, userId: new ObjectId(body.userId), role: "MANAGER", status: "ACTIVE" }, { $set: { status: "REVOKED", revokedByUserId: new ObjectId(user.id), revokedAt: new Date() } });
    return Response.json({ ok: true, revoked: result.modifiedCount }, { headers: { "Cache-Control": "no-store" } });
  }
  if (typeof body.email !== "string" || (body.role !== "ADMIN" && body.role !== "MANAGER")) return jsonError("Choose the invitation to revoke.", 400);
  const result = await db.collection("accessInvitations").updateMany({ weddingId: membership.weddingId, email: body.email.trim().toLowerCase(), role: body.role, status: "PENDING" }, { $set: { status: "REVOKED", revokedAt: new Date(), revokedByUserId: new ObjectId(user.id) } });
  return Response.json({ ok: true, revoked: result.modifiedCount }, { headers: { "Cache-Control": "no-store" } });
}
