import "server-only";

import { revokeCurrentSession } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError } from "@/lib/auth/request";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  try {
    await revokeCurrentSession();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Sign-out failed.");
    return jsonError("We couldn’t sign you out right now. Please try again.", 503);
  }
}
