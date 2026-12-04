import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { createWeddingGuest, listWeddingGuests } from "@/lib/guests/repository";

export const runtime = "nodejs";

async function getAccess(slug: string) {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false as const, response: jsonError("Please sign in to manage your guest list.", 401) };
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return { ok: false as const, response: jsonError("You don’t have access to this wedding guest list.", 404) };
  return { ok: true as const, user, membership };
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const access = await getAccess(slug);
  if (!access.ok) return access.response;
  try {
    const guests = await listWeddingGuests(access.membership.weddingId);
    return Response.json({ guests }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding guest list could not be loaded.");
    return jsonError("We couldn’t load the guest list right now.", 503);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug } = await params;
  const access = await getAccess(slug);
  if (!access.ok) return access.response;
  const body = await readJsonObject(request);
  if (!body || typeof body.name !== "string" || typeof body.email !== "string" || typeof body.partySize !== "number" || !Array.isArray(body.eventIds)) return jsonError("Add the guest’s name, email, party size, and event assignments.", 400);
  const name = body.name.trim();
  const email = body.email.trim();
  if (name.length < 2 || name.length > 100) return jsonError("Guest names must be between 2 and 100 characters.", 400);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Enter a valid email address.", 400);
  if (!Number.isInteger(body.partySize) || body.partySize < 1 || body.partySize > 5) return jsonError("Party size must be between 1 and 5, including the invited guest.", 400);
  const eventIds = body.eventIds;
  if (eventIds.length < 1 || eventIds.length > 100 || eventIds.some((id) => typeof id !== "string" || !ObjectId.isValid(id))) return jsonError("Choose at least one wedding event.", 400);
  if (new Set(eventIds).size !== eventIds.length) return jsonError("An event can only be selected once.", 400);
  try {
    const result = await createWeddingGuest({ weddingId: access.membership.weddingId, creatorId: new ObjectId(access.user.id), name, email, partySize: body.partySize, eventIds: (eventIds as string[]).map((id) => new ObjectId(id)) });
    if (result.kind === "invalid-events") return jsonError("One or more selected events are no longer available.", 400);
    if (result.kind === "duplicate") return jsonError("A guest with this email is already on your wedding list.", 409);
    return Response.json({ guest: result.guest }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding guest could not be added.");
    return jsonError("We couldn’t add this guest right now.", 503);
  }
}
