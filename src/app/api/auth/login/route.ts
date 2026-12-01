import "server-only";

import { randomBytes } from "node:crypto";
import { getDatabase } from "@/lib/db/client";
import { createSession, listManagementMemberships } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";

export const runtime = "nodejs";

const dummyHashPromise = hashPassword(randomBytes(32).toString("hex"));

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);

  const body = await readJsonObject(request);
  if (!body || typeof body.email !== "string" || typeof body.password !== "string" || body.email.length > 254 || body.password.length > 128) {
    return jsonError("Enter your email and password.", 400);
  }

  try {
    const db = await getDatabase();
    const normalizedEmail = body.email.trim().toLowerCase();
    const user = await db.collection("users").findOne({ normalizedEmail });
    const storedHash = typeof user?.passwordHash === "string" ? user.passwordHash : await dummyHashPromise;
    const passwordMatches = await verifyPassword(body.password, storedHash);

    if (!user || user.accountStatus !== "ACTIVE" || !passwordMatches) {
      return jsonError("Email or password is incorrect.", 401);
    }

    const now = new Date();
    await db.collection("users").updateOne({ _id: user._id }, { $set: { lastLoginAt: now, updatedAt: now } });
    const memberships = await listManagementMemberships(user._id.toHexString());
    await createSession(user._id);
    const coupleWedding = memberships.find((membership) => membership.role === "ADMIN");
    const workspaceHref = coupleWedding
      ? `/workspace/${coupleWedding.weddingSlug}/dashboard`
      : memberships.length === 1 ? `/workspace/${memberships[0].weddingSlug}` : memberships.length > 1 ? "/workspaces" : "/onboarding";
    return Response.json({ ok: true, workspaceHref }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Sign-in failed.");
    return jsonError("We couldn’t sign you in right now. Please try again.", 503);
  }
}
