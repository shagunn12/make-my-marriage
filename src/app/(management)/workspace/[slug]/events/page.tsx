import { notFound, redirect } from "next/navigation";
import BrandLockup from "@/components/brand-lockup";
import LogoutButton from "@/components/logout-button";
import { WorkspaceBottomNavigation, WorkspaceNavigation } from "@/components/admin-dashboard";
import WeddingEvents from "@/components/wedding-events";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { listWeddingEvents } from "@/lib/events/repository";

export default async function WeddingEventsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/events`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) notFound();
  const events = await listWeddingEvents(membership.weddingId);

  return <main className="admin-dashboard tasks-workspace events-workspace">
    <aside className="admin-sidebar">
      <div className="admin-brand"><BrandLockup/><span>WEDDING WORKSPACE</span></div>
      <p className="admin-nav-caption">YOUR WORKSPACE</p>
      <WorkspaceNavigation weddingSlug={slug} activeItem="Events & schedule" role={membership.role}/>
      <div className="admin-sidebar-bottom">
        <div className="admin-sidebar-couple"><span className="admin-avatar-mark">{membership.brideName.slice(0, 1)}{membership.groomName.slice(0, 1)}</span><span><strong>{membership.brideName} &amp; {membership.groomName}</strong><small>{membership.role === "ADMIN" ? "Admin workspace" : "Manager workspace"}</small></span></div>
      </div>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb"><span>YOUR WORKSPACE</span><b>/</b><strong>Events &amp; schedule</strong></div>
        <div className="admin-top-actions"><span className="admin-user"><span className="admin-user-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span><strong>{user.displayName}</strong><small>{membership.role}</small></span></span><LogoutButton/></div>
      </header>
      <div className="admin-content">
        <div className="tasks-route-intro"><p className="admin-eyebrow">THE CELEBRATION</p><h1>Bring your wedding events together.</h1><p>Start with suggested functions, then add the dates, venues, and details that make your celebration yours.</p></div>
        <WeddingEvents workspaceSlug={slug} initialEvents={events} defaultVenueName={membership.venueName} defaultVenueAddress={membership.venueAddress}/>
      </div>
    </div>
    <WorkspaceBottomNavigation weddingSlug={slug} activeItem="Events & schedule" role={membership.role}/>
  </main>;
}
