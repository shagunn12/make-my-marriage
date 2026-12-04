import "server-only";

import { Resend } from "resend";

let resendClient: Resend | undefined;

function client() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  resendClient ??= new Resend(apiKey);
  return resendClient;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

function eventLine(event: { name: string; startAt: string | null; venueName: string; venueAddress: string }) {
  const date = event.startAt ? new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(event.startAt)) : "Date to be confirmed";
  const venue = [event.venueName, event.venueAddress].filter(Boolean).join(" · ");
  return `<li style="padding:12px 0;border-bottom:1px solid #eadfce"><strong>${escapeHtml(event.name)}</strong><br/><span>${escapeHtml(date)}${venue ? ` · ${escapeHtml(venue)}` : ""}</span></li>`;
}

export async function sendGuestInvitation(input: {
  recipient: string;
  guestName: string;
  coupleNames: string;
  weddingName: string;
  invitationUrl: string;
  events: Array<{ name: string; startAt: string | null; venueName: string; venueAddress: string }>;
  idempotencyKey: string;
}) {
  const resend = client();
  const from = process.env.RESEND_FROM_EMAIL;
  if (!resend || !from) return { kind: "not-configured" as const };
  const result = await resend.emails.send({
    from,
    to: [input.recipient],
    subject: `${input.coupleNames} invited you to celebrate`,
    html: `<div style="font-family:Georgia,serif;color:#4a0718;max-width:560px;margin:0 auto;padding:32px;background:#fffdfa"><p style="font:600 11px Arial,sans-serif;letter-spacing:2px;color:#a47b37">A PERSONAL WEDDING INVITATION</p><h1 style="font-weight:500">You’re invited, ${escapeHtml(input.guestName)}.</h1><p style="font-size:18px;line-height:1.6">${escapeHtml(input.coupleNames)} would love to celebrate with you.</p><p>${escapeHtml(input.weddingName)}</p><ul style="padding-left:18px;line-height:1.7">${input.events.map(eventLine).join("")}</ul><p style="margin:30px 0"><a href="${escapeHtml(input.invitationUrl)}" style="padding:14px 22px;background:#700d25;color:#fff;text-decoration:none">View your invitation</a></p><p style="font:13px Arial,sans-serif;color:#71635c">Your personal link shows only the functions selected for you. Reply for each function without creating an account.</p></div>`,
  }, { idempotencyKey: input.idempotencyKey });
  if (result.error || !result.data?.id) return { kind: "failed" as const };
  return { kind: "sent" as const, providerMessageId: result.data.id };
}
