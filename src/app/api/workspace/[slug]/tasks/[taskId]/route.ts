import "server-only";

import { ObjectId } from "mongodb";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { isValidTaskDate, removeWeddingTask, updateWeddingTask, type TaskStatus } from "@/lib/tasks/repository";

export const runtime = "nodejs";

async function getAdmin(slug: string) {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false as const, response: jsonError("Please sign in to manage wedding tasks.", 401) };
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") return { ok: false as const, response: jsonError("You don’t have access to wedding tasks.", 404) };
  return { ok: true as const, membership };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; taskId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, taskId } = await params;
  if (!ObjectId.isValid(taskId)) return jsonError("Task not found.", 404);
  const access = await getAdmin(slug);
  if (!access.ok) return access.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("Enter the task changes.", 400);
  const changes: { title?: string; dueDate?: string | null; status?: TaskStatus } = {};
  if (body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim().length < 2 || body.title.trim().length > 140) {
      return jsonError("Task names must be between 2 and 140 characters.", 400);
    }
    changes.title = body.title.trim();
  }
  if (body.dueDate !== undefined) {
    if (body.dueDate === null || body.dueDate === "") changes.dueDate = null;
    else if (typeof body.dueDate !== "string" || !isValidTaskDate(body.dueDate)) return jsonError("Enter a valid due date.", 400);
    else changes.dueDate = body.dueDate;
  }
  if (body.status !== undefined) {
    if (body.status !== "OPEN" && body.status !== "COMPLETED") return jsonError("Choose a valid task status.", 400);
    changes.status = body.status;
  }
  if (Object.keys(changes).length === 0) return jsonError("Enter the task changes.", 400);

  try {
    const matched = await updateWeddingTask(access.membership.weddingId, new ObjectId(taskId), changes);
    if (!matched) return jsonError("Task not found.", 404);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding task could not be updated.");
    return jsonError("We couldn’t update that task right now.", 503);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; taskId: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug, taskId } = await params;
  if (!ObjectId.isValid(taskId)) return jsonError("Task not found.", 404);
  const access = await getAdmin(slug);
  if (!access.ok) return access.response;

  try {
    const deleted = await removeWeddingTask(access.membership.weddingId, new ObjectId(taskId));
    if (!deleted) return jsonError("Task not found.", 404);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Wedding task could not be removed.");
    return jsonError("We couldn’t remove that task right now.", 503);
  }
}
