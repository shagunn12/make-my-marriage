import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { getDatabase } from "@/lib/db/client";
import { getAuthenticatedUser } from "@/lib/auth/session";
import WorkspaceInvitationAccept from "@/components/workspace-invitation-accept";

export const runtime = "nodejs";

export default async function WorkspaceInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (token.length > 200) notFound();
  const hash = createHash("sha256").update(token).digest("hex");
  const db = await getDatabase();
  const invitation = await db.collection("accessInvitations").findOne({ tokenHash: hash, status: "PENDING", expiresAt: { $gt: new Date() } }, { projection: { email: 1 } });
  if (!invitation || typeof invitation.email !== "string") notFound();
  const user = await getAuthenticatedUser();
  return <WorkspaceInvitationAccept token={token} email={invitation.email} signedIn={Boolean(user)} />;
}
