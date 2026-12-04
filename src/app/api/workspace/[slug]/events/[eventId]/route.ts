import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { archiveWeddingEvent, setWeddingEventPublication, updateWeddingEvent } from "@/lib/events/repository";

export const runtime = "nodejs";

async function getAccess(slug: string) {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false as const, response: jsonError("Please sign in to manage wedding events.", 401) };
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return { ok: false as const, response: jsonError("You don’t have access to wedding events.", 404) };
  return { ok: true as const, user, membership };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; eventId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, eventId } = await params;
  if (!ObjectId.isValid(eventId)) return jsonError("That event could not be found.", 404);
  const access = await getAccess(slug);
  if (!access.ok) return access.response;
  const body = await readJsonObject(request);
  if (body?.action === "publish" || body?.action === "unpublish") {
    try {
      const event = await setWeddingEventPublication({
        weddingId: access.membership.weddingId,
        eventId: new ObjectId(eventId),
        userId: new ObjectId(access.user.id),
        status: body.action === "publish" ? "PUBLISHED" : "DRAFT",
      });
      return event ? Response.json({ event }, { headers: { "Cache-Control": "no-store" } }) : jsonError("That event could not be found.", 404);
    } catch {
      console.error("Wedding event publication status could not be changed.");
      return jsonError("We couldn’t update the event status right now.", 503);
    }
  }
  if (!body || typeof body.name !== "string" || typeof body.startAt !== "string" || typeof body.venueName !== "string" || typeof body.venueAddress !== "string" || typeof body.description !== "string") {
    return jsonError("Enter an event name and date, then review the optional details.", 400);
  }
  const name = body.name.trim();
  const venueName = body.venueName.trim();
  const venueAddress = body.venueAddress.trim();
  const description = body.description.trim();
  if (name.length < 2 || name.length > 100) return jsonError("Event names must be between 2 and 100 characters.", 400);
  const startAt = new Date(body.startAt);
  if (!Number.isFinite(startAt.valueOf()) || startAt.toISOString() !== body.startAt) return jsonError("Choose a valid event date and time.", 400);
  if (venueName.length > 140 || venueAddress.length > 300 || description.length > 1200) return jsonError("One of the event details is too long.", 400);
  try {
    const event = await updateWeddingEvent({ weddingId: access.membership.weddingId, eventId: new ObjectId(eventId), userId: new ObjectId(access.user.id), name, startAt, venueName, venueAddress, description });
    return event ? Response.json({ event }, { headers: { "Cache-Control": "no-store" } }) : jsonError("That event could not be found.", 404);
  } catch {
    console.error("Wedding event could not be updated.");
    return jsonError("We couldn’t update that event right now.", 503);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; eventId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, eventId } = await params;
  if (!ObjectId.isValid(eventId)) return jsonError("That event could not be found.", 404);
  const access = await getAccess(slug);
  if (!access.ok) return access.response;
  try {
    const archived = await archiveWeddingEvent(access.membership.weddingId, new ObjectId(eventId), new ObjectId(access.user.id));
    return archived ? Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } }) : jsonError("That event could not be found.", 404);
  } catch {
    console.error("Wedding event could not be archived.");
    return jsonError("We couldn’t remove that event right now.", 503);
  }
}
