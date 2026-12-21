import { notFound, redirect } from "next/navigation";
import BrandLockup from "@/components/brand-lockup";
import LogoutButton from "@/components/logout-button";
import { WorkspaceBottomNavigation, WorkspaceNavigation } from "@/components/admin-dashboard";
import WeddingGuests from "@/components/wedding-guests";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { listPublishedWeddingEvents } from "@/lib/events/repository";
import { listWeddingGuests } from "@/lib/guests/repository";

export const runtime = "nodejs";

export default async function WeddingGuestsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/guests`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) notFound();
  const [events, guests] = await Promise.all([listPublishedWeddingEvents(membership.weddingId), listWeddingGuests(membership.weddingId)]);

  return <main className="admin-dashboard tasks-workspace guests-workspace">
    <aside className="admin-sidebar">
      <div className="admin-brand"><BrandLockup/><span>WEDDING WORKSPACE</span></div>
      <p className="admin-nav-caption">YOUR WORKSPACE</p>
      <WorkspaceNavigation weddingSlug={slug} activeItem="Guests & RSVPs" role={membership.role}/>
      <div className="admin-sidebar-bottom"><div className="admin-sidebar-couple"><span className="admin-avatar-mark">{membership.brideName.slice(0, 1)}{membership.groomName.slice(0, 1)}</span><span><strong>{membership.brideName} &amp; {membership.groomName}</strong><small>{membership.role === "ADMIN" ? "Admin workspace" : "Manager workspace"}</small></span></div></div>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar"><div className="admin-breadcrumb"><span>YOUR WORKSPACE</span><b>/</b><strong>Guests &amp; RSVPs</strong></div><div className="admin-top-actions"><span className="admin-user"><span className="admin-user-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span><strong>{user.displayName}</strong><small>{membership.role}</small></span></span><LogoutButton/></div></header>
      <div className="admin-content">
        <div className="tasks-route-intro"><p className="admin-eyebrow">YOUR PEOPLE, YOUR WAY</p><h1>Invite the people you love.</h1><p>Add guests, choose the wedding functions they’re invited to, and follow their replies. Guests use a personal link, no account needed.</p></div>
        <WeddingGuests workspaceSlug={slug} initialGuests={guests} events={events}/>
      </div>
    </div>
    <WorkspaceBottomNavigation weddingSlug={slug} activeItem="Guests & RSVPs" role={membership.role}/>
  </main>;
}
