import "server-only";

import { cookies } from "next/headers";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { resolveGuestInvitation } from "@/lib/guests/repository";

export const runtime = "nodejs";
const GUEST_COOKIE = "mmm_guest";

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const body = await readJsonObject(request);
  if (!body || typeof body.token !== "string" || body.token.length < 32 || body.token.length > 128) return jsonError("This invitation link is not valid.", 404);
  try {
    const invitation = await resolveGuestInvitation(body.token);
    if (!invitation) return jsonError("This invitation link has expired or was revoked.", 404);
    const cookieStore = await cookies();
    cookieStore.set(GUEST_COOKIE, body.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Guest invitation link could not be exchanged.");
    return jsonError("We couldn’t open this invitation right now.", 503);
  }
}
