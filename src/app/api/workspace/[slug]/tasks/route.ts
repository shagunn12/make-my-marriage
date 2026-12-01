import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { insertWeddingTask, isValidTaskDate, listWeddingTasks } from "@/lib/tasks/repository";

export const runtime = "nodejs";

async function getAdmin(slug: string) {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false as const, response: jsonError("Please sign in to view wedding tasks.", 401) };
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") return { ok: false as const, response: jsonError("You don’t have access to wedding tasks.", 404) };
  return { ok: true as const, user, membership };
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const access = await getAdmin(slug);
  if (!access.ok) return access.response;

  try {
    const tasks = await listWeddingTasks(access.membership.weddingId);
    return Response.json({ tasks }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding tasks could not be loaded.");
    return jsonError("We couldn’t load your tasks right now.", 503);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug } = await params;
  const access = await getAdmin(slug);
  if (!access.ok) return access.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.title !== "string") return jsonError("Enter a task name.", 400);
  const title = body.title.trim();
  if (title.length < 2 || title.length > 140) return jsonError("Task names must be between 2 and 140 characters.", 400);
  const dueDate = body.dueDate === undefined || body.dueDate === null || body.dueDate === "" ? null : body.dueDate;
  if (dueDate !== null && (typeof dueDate !== "string" || !isValidTaskDate(dueDate))) {
    return jsonError("Enter a valid due date.", 400);
  }

  try {
    const task = await insertWeddingTask({
      weddingId: access.membership.weddingId,
      createdByUserId: new ObjectId(access.user.id),
      title,
      dueDate,
    });
    return Response.json({ task }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding task could not be created.");
    return jsonError("We couldn’t create that task right now.", 503);
  }
}
