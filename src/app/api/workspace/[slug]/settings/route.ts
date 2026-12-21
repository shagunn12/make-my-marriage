import "server-only";

import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { getDatabase } from "@/lib/db/client";

export const runtime = "nodejs";

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to change wedding settings.", 401);
  const { slug } = await params;
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") return jsonError("Only wedding Admins can change wedding settings.", 403);
  const body = await readJsonObject(request);
  if (!body || typeof body.brideName !== "string" || typeof body.groomName !== "string" || typeof body.weddingDate !== "string" || typeof body.venueName !== "string" || typeof body.venueAddress !== "string") {
    return jsonError("Complete the couple, date, and venue details.", 400);
  }
  const brideName = body.brideName.trim();
  const groomName = body.groomName.trim();
  const venueName = body.venueName.trim();
  const venueAddress = body.venueAddress.trim();
  if (brideName.length < 2 || brideName.length > 100 || groomName.length < 2 || groomName.length > 100) return jsonError("Enter both names using 2 to 100 characters.", 400);
  if (!isValidDateOnly(body.weddingDate)) return jsonError("Enter a valid wedding date.", 400);
  if (venueName.length < 2 || venueName.length > 140 || venueAddress.length < 4 || venueAddress.length > 300) return jsonError("Enter a venue name and address.", 400);

  try {
    const result = await (await getDatabase()).collection("weddings").updateOne(
      { _id: membership.weddingId, slug, lifecycleState: "ACTIVE" },
      { $set: {
        name: `${brideName} & ${groomName}`,
        couple: { brideName, groomName },
        weddingDate: body.weddingDate,
        venue: { name: venueName, address: venueAddress },
        updatedAt: new Date(),
      } },
    );
    if (!result.matchedCount) return jsonError("Wedding workspace not found.", 404);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding settings could not be updated.");
    return jsonError("We couldn’t save your wedding settings right now.", 503);
  }
}
