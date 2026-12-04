import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError } from "@/lib/auth/request";
import { prepareGuestInvitationSend, setGuestInvitationStatus } from "@/lib/guests/repository";
import { sendGuestInvitation } from "@/lib/email/resend";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string; guestId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, guestId } = await params;
  if (!ObjectId.isValid(guestId)) return jsonError("That guest could not be found.", 404);
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to send invitations.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to this wedding guest list.", 404);
  const appUrl = process.env.APP_URL;
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return jsonError("Email isn’t configured yet. Set RESEND_API_KEY and RESEND_FROM_EMAIL in .env.local, then restart the server.", 503);
  if (!appUrl) return jsonError("The app’s public URL is not configured yet.", 503);
  try {
    const invitation = await prepareGuestInvitationSend(membership.weddingId, new ObjectId(guestId));
    if (invitation.kind === "rate-limited") return jsonError("Please wait a minute before trying to send this invitation again.", 429);
    if (invitation.kind === "not-found") return jsonError("That guest could not be found.", 404);
    if (invitation.kind === "no-events") return jsonError("Assign this guest to at least one published event before sending an invitation.", 400);
    const invitationUrl = new URL(`/invitation/${encodeURIComponent(invitation.token)}`, appUrl).toString();
    const coupleNames = [invitation.wedding.brideName, invitation.wedding.groomName].filter(Boolean).join(" & ") || invitation.wedding.name;
    const delivery = await sendGuestInvitation({
      recipient: invitation.guest.email,
      guestName: invitation.guest.name,
      coupleNames,
      weddingName: invitation.wedding.name,
      invitationUrl,
      events: invitation.events,
      idempotencyKey: invitation.idempotencyKey,
    }).catch(() => ({ kind: "failed" as const }));
    await setGuestInvitationStatus(membership.weddingId, new ObjectId(guestId), delivery.kind === "sent" ? "SENT" : "FAILED");
    return Response.json({ delivery: delivery.kind, invitationUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding invitation email could not be sent.");
    return jsonError("We couldn’t send this invitation right now. Please try again later.", 503);
  }
}
