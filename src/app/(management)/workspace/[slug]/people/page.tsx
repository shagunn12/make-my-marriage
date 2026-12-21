import { notFound, redirect } from "next/navigation";
import { WorkspacePageShell } from "@/components/admin-dashboard";
import WorkspaceAccessPanel from "@/components/workspace-access-panel";
import { getWorkspaceAccessOverview } from "@/lib/access/overview";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";

export default async function WeddingPeoplePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/people`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") notFound();
  const accessOverview = await getWorkspaceAccessOverview(membership.weddingId);
  return <WorkspacePageShell weddingSlug={slug} brideName={membership.brideName} groomName={membership.groomName} userName={user.displayName} role="ADMIN" activeItem="People & access">
    <div className="tasks-route-intro"><p className="admin-eyebrow">YOUR WEDDING TEAM</p><h1>Bring your people in.</h1><p>Invite your partner as the second Admin or add trusted helpers as Managers. Only Admins can change workspace access.</p></div>
    <WorkspaceAccessPanel slug={slug} initialData={accessOverview}/>
  </WorkspacePageShell>;
}
