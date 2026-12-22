import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { jsonError } from "@/lib/auth/request";
import { createGalleryReadUrl, isGalleryStorageConfigured } from "@/lib/gallery/storage";
import { listGalleryPhotos } from "@/lib/gallery/repository";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to view the wedding gallery.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to this wedding gallery.", 404);
  const search = new URL(request.url).searchParams;
  const offsetText = search.get("offset") ?? "0";
  const limitText = search.get("limit") ?? "36";
  const eventText = search.get("eventId");
  if (!/^\d{1,7}$/.test(offsetText) || !/^\d{1,2}$/.test(limitText)) return jsonError("Choose a valid photo page.", 400);
  const offset = Number(offsetText);
  const limit = Number(limitText);
  if (offset > 1_000_000 || limit < 1 || limit > 60 || (eventText && !ObjectId.isValid(eventText))) return jsonError("Choose a valid photo page.", 400);
  try {
    const page = await listGalleryPhotos(membership.weddingId, eventText ? new ObjectId(eventText) : null, offset, limit);
    const photos = isGalleryStorageConfigured() ? await Promise.all(page.photos.map(async ({ objectKey, ...photo }) => ({ ...photo, imageUrl: await createGalleryReadUrl(objectKey) }))) : [];
    return Response.json({ photos, hasMore: page.hasMore, nextOffset: page.nextOffset, storageReady: isGalleryStorageConfigured() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding gallery photos could not be loaded.");
    return jsonError("We couldn’t load gallery photos right now.", 503);
  }
}
