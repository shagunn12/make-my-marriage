import "server-only";

import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { updateGuestRsvp } from "@/lib/guests/repository";

export const runtime = "nodejs";

export async function PATCH(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const cookieStore = await cookies();
  const token = cookieStore.get("mmm_guest")?.value;
  if (!token) return jsonError("Open your personal invitation link to reply.", 401);
  const body = await readJsonObject(request);
  if (!body || typeof body.eventId !== "string" || !ObjectId.isValid(body.eventId) || (body.status !== "ATTENDING" && body.status !== "DECLINED") || typeof body.attendanceCount !== "number" || !Number.isInteger(body.attendanceCount)) {
    return jsonError("Choose whether you can attend and how many people will join you.", 400);
  }
  try {
    const result = await updateGuestRsvp({ token, eventId: new ObjectId(body.eventId), status: body.status, attendanceCount: body.attendanceCount });
    if (result === "invalid-link") return jsonError("This invitation link is no longer active.", 404);
    if (result === "event-not-invited") return jsonError("That event isn’t part of your invitation.", 404);
    if (result === "invalid-count") return jsonError("The guest count must fit your invitation.", 400);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Guest RSVP could not be saved.");
    return jsonError("We couldn’t save your reply right now.", 503);
  }
}
