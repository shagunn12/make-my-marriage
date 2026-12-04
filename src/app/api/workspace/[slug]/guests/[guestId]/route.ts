import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError } from "@/lib/auth/request";
import { removeWeddingGuest } from "@/lib/guests/repository";

export const runtime = "nodejs";

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; guestId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, guestId } = await params;
  if (!ObjectId.isValid(guestId)) return jsonError("That guest could not be found.", 404);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to manage your guest list.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to this wedding guest list.", 404);
  try {
    const removed = await removeWeddingGuest(membership.weddingId, new ObjectId(guestId));
    return removed ? Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } }) : jsonError("That guest could not be found.", 404);
  } catch {
    console.error("Wedding guest could not be removed.");
    return jsonError("We couldn’t remove this guest right now.", 503);
  }
}
