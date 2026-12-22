import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { createGalleryLink } from "@/lib/gallery/repository";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to create a gallery link.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to this wedding gallery.", 404);
  const body = await readJsonObject(request);
  if (!body || (body.scopeType !== "MAIN" && body.scopeType !== "EVENT")) return jsonError("Choose a gallery scope.", 400);
  if (body.scopeType === "MAIN" && body.eventId !== null) return jsonError("The main gallery does not use an event ID.", 400);
  if (body.scopeType === "EVENT" && (typeof body.eventId !== "string" || !ObjectId.isValid(body.eventId))) return jsonError("Choose a valid wedding event.", 400);
  try {
    const result = await createGalleryLink({ weddingId: membership.weddingId, userId: new ObjectId(user.id), scopeType: body.scopeType, eventId: typeof body.eventId === "string" ? new ObjectId(body.eventId) : null });
    if (result.kind === "invalid-event") return jsonError("Only a published event can have a gallery link.", 400);
    return Response.json({ link: result.link, token: result.token }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding gallery link could not be created.");
    return jsonError("We couldn’t create the gallery link right now.", 503);
  }
}
