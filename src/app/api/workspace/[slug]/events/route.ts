import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { createWeddingEvent, listWeddingEvents } from "@/lib/events/repository";

export const runtime = "nodejs";

async function getMembership(slug: string) {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false as const, response: jsonError("Please sign in to view wedding events.", 401) };
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return { ok: false as const, response: jsonError("You don’t have access to wedding events.", 404) };
  return { ok: true as const, user, membership };
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const access = await getMembership(slug);
  if (!access.ok) return access.response;
  try {
    const events = await listWeddingEvents(access.membership.weddingId);
    return Response.json({ events }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding events could not be loaded.");
    return jsonError("We couldn’t load your events right now.", 503);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug } = await params;
  const access = await getMembership(slug);
  if (!access.ok) return access.response;
  const body = await readJsonObject(request);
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
    const event = await createWeddingEvent({
      weddingId: access.membership.weddingId,
      userId: new ObjectId(access.user.id),
      name,
      startAt,
      venueName,
      venueAddress,
      description,
    });
    return Response.json({ event }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding event could not be created.");
    return jsonError("We couldn’t save that event right now.", 503);
  }
}
