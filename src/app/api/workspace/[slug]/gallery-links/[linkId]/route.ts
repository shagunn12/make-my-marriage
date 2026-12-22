import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError } from "@/lib/auth/request";
import { revokeGalleryLink } from "@/lib/gallery/repository";

export const runtime = "nodejs";

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; linkId: string }> }) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, linkId } = await params;
  if (!ObjectId.isValid(linkId)) return jsonError("Gallery link not found.", 404);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to revoke a gallery link.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to this wedding gallery.", 404);
  try {
    const revoked = await revokeGalleryLink(membership.weddingId, new ObjectId(linkId));
    return revoked ? Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } }) : jsonError("Gallery link not found.", 404);
  } catch {
    console.error("Wedding gallery link could not be revoked.");
    return jsonError("We couldn’t revoke the gallery link right now.", 503);
  }
}
