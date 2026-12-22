import "server-only";

import { jsonError, isSameOriginRequest, readJsonObject } from "@/lib/auth/request";
import { createGalleryUploadIntent, resolvePublicGalleryLink } from "@/lib/gallery/repository";
import { createGalleryUploadUrl, isAllowedGalleryImage } from "@/lib/gallery/storage";
import { ObjectId } from "mongodb";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return jsonError("This gallery link is not valid.", 404);
  const body = await readJsonObject(request);
  if (!body || typeof body.eventId !== "string" || typeof body.contentType !== "string" || typeof body.sizeBytes !== "number" || !isAllowedGalleryImage(body.contentType, body.sizeBytes)) return jsonError("Choose a JPEG, PNG, or WebP photo up to 15 MB.", 400);
  try {
    const link = await resolvePublicGalleryLink(token);
    if (!link) return jsonError("This gallery link is no longer available.", 404);
    if (!link.events.some((event) => event.id === body.eventId)) return jsonError("Choose an event available through this gallery link.", 400);
    const intent = await createGalleryUploadIntent({ galleryLinkId: link.id, weddingId: link.weddingId, eventId: new ObjectId(body.eventId), contentType: body.contentType, sizeBytes: body.sizeBytes });
    if (intent.kind === "revoked") return jsonError("This gallery link is no longer available.", 404);
    if (intent.kind === "rate-limited") return jsonError("This gallery has reached its upload limit for now. Please try again later.", 429);
    const uploadUrl = await createGalleryUploadUrl(intent.objectKey, body.contentType, body.sizeBytes);
    return Response.json({ uploadId: intent.uploadId, uploadUrl, contentType: body.contentType }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "Wedding photo storage is not configured yet.") return jsonError("Photo sharing is being prepared. Please try again later.", 503);
    console.error("Gallery upload could not be prepared.");
    return jsonError("We couldn’t prepare this photo upload right now.", 503);
  }
}
