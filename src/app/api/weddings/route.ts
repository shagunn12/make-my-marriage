import "server-only";

import { randomBytes } from "node:crypto";
import { MongoServerError, ObjectId } from "mongodb";
import { getDatabase } from "@/lib/db/client";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";

export const runtime = "nodejs";

function slugPart(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "wedding";
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in before creating a wedding.", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.brideName !== "string" || typeof body.groomName !== "string" ||
      typeof body.weddingDate !== "string" || typeof body.venueName !== "string" || typeof body.venueAddress !== "string") {
    return jsonError("Complete the couple, date, and venue details.", 400);
  }

  const brideName = body.brideName.trim();
  const groomName = body.groomName.trim();
  const weddingDate = body.weddingDate;
  const venueName = body.venueName.trim();
  const venueAddress = body.venueAddress.trim();
  if (brideName.length < 2 || brideName.length > 100 || groomName.length < 2 || groomName.length > 100) {
    return jsonError("Enter both names using 2 to 100 characters.", 400);
  }
  if (!isValidDateOnly(weddingDate)) return jsonError("Enter a valid wedding date.", 400);
  if (venueName.length < 2 || venueName.length > 140 || venueAddress.length < 4 || venueAddress.length > 300) {
    return jsonError("Enter a venue name and address.", 400);
  }

  const db = await getDatabase();
  const weddings = db.collection("weddings");
  const memberships = db.collection("memberships");
  try {
    const legacyIndexes = await weddings.listIndexes().toArray().catch((error: unknown) => {
      if (error instanceof MongoServerError && error.code === 26) return [];
      throw error;
    });
    for (const index of legacyIndexes) {
      if (Object.hasOwn(index.key, "singletonKey")) await weddings.dropIndex(index.name);
    }
    await Promise.all([
      weddings.createIndex({ slug: 1 }, { name: "uq_weddings_slug", unique: true }),
      memberships.createIndex({ weddingId: 1, userId: 1 }, { name: "uq_memberships_wedding_user", unique: true }),
      memberships.createIndex({ userId: 1 }, {
        name: "uq_memberships_one_active_admin_wedding_per_user",
        unique: true,
        partialFilterExpression: { role: "ADMIN", status: "ACTIVE" },
      }),
    ]);

    const existingAdminMembership = await memberships.findOne({
      userId: new ObjectId(user.id), role: "ADMIN", status: "ACTIVE",
    }, { projection: { weddingId: 1 } });
    if (existingAdminMembership) {
      return jsonError("This account already has a wedding. Open that wedding workspace to continue.", 409);
    }

    const now = new Date();
    let slug = "";
    let weddingId: ObjectId | undefined;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      slug = `${slugPart(brideName)}-${slugPart(groomName)}-${randomBytes(3).toString("hex")}`;
      try {
        const candidate = await weddings.insertOne({
          name: `${brideName} & ${groomName}`,
          slug,
          couple: { brideName, groomName },
          weddingDate,
          timezone: "Asia/Kolkata",
          currency: "INR",
          venue: { name: venueName, address: venueAddress },
          settings: { maxPartySize: 5, companionLimit: 4, livestreamUrl: null },
          lifecycleState: "ACTIVE",
          archivedAt: null,
          deletedAt: null,
          createdByUserId: new ObjectId(user.id),
          createdAt: now,
          updatedAt: now,
        });
        weddingId = candidate.insertedId;
        break;
      } catch (error) {
        if (!(error instanceof MongoServerError) || error.code !== 11000 || attempt === 4) throw error;
      }
    }

    if (!weddingId) return jsonError("We couldn’t create a unique workspace address. Please try again.", 503);

    try {
      await memberships.insertOne({
        weddingId,
        userId: new ObjectId(user.id),
        role: "ADMIN",
        status: "ACTIVE",
        grantedByUserId: null,
        grantedAt: now,
        revokedByUserId: null,
        revokedAt: null,
      });
    } catch (error) {
      await weddings.deleteOne({ _id: weddingId });
      if (error instanceof MongoServerError && error.code === 11000 && Object.hasOwn(error.keyPattern ?? {}, "userId")) {
        return jsonError("This account already has a wedding. Open that wedding workspace to continue.", 409);
      }
      throw error;
    }

    return Response.json({ ok: true, slug }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding workspace creation failed.");
    return jsonError("We couldn’t create the wedding workspace. Please try again.", 503);
  }
}
