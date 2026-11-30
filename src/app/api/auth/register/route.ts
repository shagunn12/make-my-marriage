import "server-only";

import { MongoServerError } from "mongodb";
import { getDatabase } from "@/lib/db/client";
import { createSession } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);

  const body = await readJsonObject(request);
  if (!body || typeof body.displayName !== "string" || typeof body.email !== "string" || typeof body.password !== "string") {
    return jsonError("Enter your name, email, and password.", 400);
  }

  const displayName = body.displayName.trim();
  const email = body.email.trim();
  const normalizedEmail = email.toLowerCase();
  const password = body.password;

  if (displayName.length < 2 || displayName.length > 100) return jsonError("Name must be between 2 and 100 characters.", 400);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Enter a valid email address.", 400);
  if (password.length < 12 || password.length > 128) return jsonError("Password must be between 12 and 128 characters.", 400);

  try {
    const db = await getDatabase();
    const users = db.collection("users");
    await users.createIndex({ normalizedEmail: 1 }, { name: "uq_users_normalized_email", unique: true });

    const now = new Date();
    const result = await users.insertOne({
      displayName,
      email,
      normalizedEmail,
      passwordHash: await hashPassword(password),
      emailVerifiedAt: null,
      accountStatus: "ACTIVE",
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await createSession(result.insertedId);
    return Response.json({ ok: true, needsAccessGrant: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return jsonError("An account with this email already exists. Try signing in.", 409);
    }
    console.error("Account registration failed.");
    return jsonError("We couldn’t create your account right now. Please try again.", 503);
  }
}
