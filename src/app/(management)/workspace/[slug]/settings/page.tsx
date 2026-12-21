import { notFound, redirect } from "next/navigation";
import { WorkspacePageShell } from "@/components/admin-dashboard";
import WeddingSettingsForm from "@/components/wedding-settings-form";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";

export default async function WeddingSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/settings`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") notFound();
  return <WorkspacePageShell weddingSlug={slug} brideName={membership.brideName} groomName={membership.groomName} userName={user.displayName} role="ADMIN" activeItem="Wedding settings">
    <div className="tasks-route-intro"><p className="admin-eyebrow">WEDDING SETTINGS</p><h1>Keep your wedding details up to date.</h1><p>Update the couple’s names, date, and venue details for this workspace.</p></div>
    <WeddingSettingsForm slug={slug} initialSettings={{ brideName: membership.brideName, groomName: membership.groomName, weddingDate: membership.weddingDate, venueName: membership.venueName, venueAddress: membership.venueAddress }}/>
  </WorkspacePageShell>;
}
