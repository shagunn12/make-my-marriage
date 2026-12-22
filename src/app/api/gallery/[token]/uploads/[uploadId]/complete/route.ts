import "server-only";

import { ObjectId } from "mongodb";
import { isSameOriginRequest, jsonError } from "@/lib/auth/request";
import { activateGalleryUpload, getGalleryUploadIntent, resolvePublicGalleryLink } from "@/lib/gallery/repository";
import { verifyUploadedGalleryImage } from "@/lib/gallery/storage";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ token: string; uploadId: string }> }) {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { token, uploadId } = await params;
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token) || !ObjectId.isValid(uploadId)) return jsonError("This upload can’t be completed.", 404);
  try {
    const link = await resolvePublicGalleryLink(token);
    if (!link) return jsonError("This gallery link is no longer available.", 404);
    const intent = await getGalleryUploadIntent(link.id, new ObjectId(uploadId));
    if (!intent || !link.events.some((event) => event.id === intent.eventId.toHexString())) return jsonError("This photo upload has expired. Please try again.", 410);
    const verified = await verifyUploadedGalleryImage(intent.objectKey, intent.contentType, intent.sizeBytes);
    if (!verified) return jsonError("The uploaded file is not a supported image or its details changed. Please try again.", 400);
    const photo = await activateGalleryUpload({ uploadId: intent._id, galleryLinkId: link.id });
    if (!photo) return jsonError("This photo upload has already been completed or expired.", 410);
    return Response.json({ photoId: photo.id }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "Wedding photo storage is not configured yet.") return jsonError("Photo sharing is being prepared. Please try again later.", 503);
    console.error("Gallery upload could not be verified.");
    return jsonError("We couldn’t verify this photo upload right now.", 503);
  }
}
