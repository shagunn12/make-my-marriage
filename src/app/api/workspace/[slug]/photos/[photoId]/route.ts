import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError } from "@/lib/auth/request";
import { deleteWeddingPhoto, markWeddingPhotoDeleted } from "@/lib/gallery/repository";
import { deleteGalleryObject } from "@/lib/gallery/storage";

export const runtime = "nodejs";

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; photoId: string }> }) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, photoId } = await params;
  if (!ObjectId.isValid(photoId)) return jsonError("Photo not found.", 404);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to remove a wedding photo.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to this wedding gallery.", 404);
  try {
    const photo = await deleteWeddingPhoto(membership.weddingId, new ObjectId(photoId), new ObjectId(user.id));
    if (!photo) return jsonError("Photo not found.", 404);
    await deleteGalleryObject(photo.objectKey);
    await markWeddingPhotoDeleted(membership.weddingId, new ObjectId(photoId), new ObjectId(user.id));
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding gallery photo could not be deleted.");
    return jsonError("We couldn’t remove this photo right now.", 503);
  }
}
