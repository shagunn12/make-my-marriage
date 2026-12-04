import "server-only";

import { Resend } from "resend";

let resend: Resend | undefined;

export async function sendAccessInvitation(input: { to: string; inviter: string; couple: string; role: "ADMIN" | "MANAGER"; url: string; idempotencyKey: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!key || !from) return false;
  resend ??= new Resend(key);
  const role = input.role === "ADMIN" ? "co-Admin" : "Manager";
  const htmlText = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
  const result = await resend.emails.send({
    from,
    to: [input.to],
    subject: `${input.inviter} invited you to plan ${input.couple}`,
    html: `<div style="font-family:Arial,sans-serif;color:#4a0718;max-width:560px;margin:auto;padding:32px;background:#fffdfa"><p style="font-size:11px;letter-spacing:2px;color:#a47b37">MAKE MY MARRIAGE</p><h1 style="font-family:Georgia,serif;font-weight:500">You’re invited to join the wedding workspace</h1><p>${htmlText(input.inviter)} invited you to join ${htmlText(input.couple)} as a ${role}.</p><p><a href="${htmlText(input.url)}" style="display:inline-block;padding:14px 22px;background:#700d25;color:white;text-decoration:none">Review invitation</a></p><p>This private link expires in 7 days.</p></div>`,
  }, { idempotencyKey: input.idempotencyKey });
  return !result.error;
}
