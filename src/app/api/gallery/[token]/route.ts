import "server-only";

import { ObjectId } from "mongodb";
import { jsonError } from "@/lib/auth/request";
import { createGalleryReadUrl, isGalleryStorageConfigured } from "@/lib/gallery/storage";
import { listGalleryPhotos, resolvePublicGalleryLink } from "@/lib/gallery/repository";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return jsonError("This gallery link is not valid.", 404);
  try {
    const link = await resolvePublicGalleryLink(token);
    if (!link) return jsonError("This gallery link is no longer available.", 404);
    const search = new URL(request.url).searchParams;
    const eventText = search.get("eventId");
    let eventId: ObjectId | null = null;
    if (link.scopeType === "EVENT") eventId = link.selectedEventId ? new ObjectId(link.selectedEventId) : null;
    else if (eventText) {
      if (!ObjectId.isValid(eventText) || !link.events.some((event) => event.id === eventText)) return jsonError("Choose an available wedding event.", 400);
      eventId = new ObjectId(eventText);
    }
    const offsetText = search.get("offset") ?? "0";
    if (!/^\d{1,7}$/.test(offsetText) || Number(offsetText) > 1_000_000) return jsonError("Choose a valid photo page.", 400);
    const page = eventId ? await listGalleryPhotos(link.weddingId, eventId, Number(offsetText), 24) : { photos: [], hasMore: false, nextOffset: 0 };
    const photos = isGalleryStorageConfigured() ? await Promise.all(page.photos.map(async ({ objectKey, ...photo }) => ({ ...photo, imageUrl: await createGalleryReadUrl(objectKey) }))) : [];
    return Response.json({
      gallery: { weddingName: link.weddingName, brideName: link.brideName, groomName: link.groomName, scopeType: link.scopeType, selectedEventId: link.selectedEventId, events: link.events },
      photos,
      hasMore: page.hasMore,
      nextOffset: page.nextOffset,
      storageReady: isGalleryStorageConfigured(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Public wedding gallery could not be loaded.");
    return jsonError("We couldn’t load this gallery right now.", 503);
  }
}
