import "server-only";

import type { ObjectId } from "mongodb";
import type { WorkspaceAccessData } from "@/components/workspace-access-panel";
import { getDatabase } from "@/lib/db/client";

export async function getWorkspaceAccessOverview(weddingId: ObjectId): Promise<WorkspaceAccessData> {
  const db = await getDatabase();
  const [invitations, managers] = await Promise.all([
    db.collection("accessInvitations").find({ weddingId, status: "PENDING", expiresAt: { $gt: new Date() } }, { projection: { email: 1, role: 1, expiresAt: 1 } }).sort({ createdAt: -1 }).limit(30).toArray(),
    db.collection("memberships").aggregate([
      { $match: { weddingId, role: "MANAGER", status: "ACTIVE" } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $project: { id: { $toString: "$_id" }, displayName: "$user.displayName", email: "$user.email" } },
    ]).toArray(),
  ]);
  return {
    invitations: invitations.map((item) => ({ email: item.email as string, role: item.role as "ADMIN" | "MANAGER", expiresAt: (item.expiresAt as Date).toISOString() })),
    managers: managers.map((item) => ({ id: item.id as string, displayName: item.displayName as string, email: item.email as string })),
  };
}
