import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import LogoutButton from "@/components/logout-button";
import BrandLockup from "@/components/brand-lockup";

export default async function WeddingWorkspacePage({ params }: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) notFound();

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <BrandLockup href={`/workspace/${slug}`} />
        <div className="workspace-user"><span>{user.displayName}<small>{membership.role}</small></span><LogoutButton /></div>
      </header>
      <section className="workspace-content workspace-overview">
        <div className="workspace-heading-row">
          <p className="auth-eyebrow">Wedding workspace</p>
          <span className="workspace-status-badge">Workspace created</span>
        </div>
        <h1>{membership.brideName} <i>&amp;</i> {membership.groomName}</h1>
        <p className="workspace-subtitle">Your private planning space is ready. Scheduling, guest, and team tools will appear here as we build them.</p>
        <div className="wedding-summary-grid">
          <article><span>Wedding date</span><strong>{membership.weddingDate}</strong></article>
          <article><span>Venue</span><strong>{membership.venueName}</strong><small>{membership.venueAddress}</small></article>
          <article><span>Your role</span><strong>{membership.role}</strong></article>
        </div>
        {membership.role === "ADMIN" ? (
          <div className="workspace-dashboard-card">
            <div>
              <p className="auth-eyebrow">For the couple</p>
              <h2>Your planning dashboard</h2>
              <p>Bring your wedding plans together and keep track of what’s next.</p>
            </div>
            <span className="coming-soon-badge">Coming soon</span>
            <Link href={`/workspace/${slug}/dashboard`} aria-label="Open the Admin dashboard preview">Preview dashboard <span aria-hidden="true">→</span></Link>
          </div>
        ) : (
          <div className="workspace-next-step">
            <span className="coming-soon-badge">Coming soon</span>
            <strong>Helper workspace</strong>
            <p>Your shared wedding details are here. Manager planning tools will be added as the workspace grows.</p>
          </div>
        )}

        <section className="workspace-tools" aria-labelledby="workspace-tools-heading">
          <div className="workspace-tools-heading">
            <div><p className="auth-eyebrow">Your wedding, in one place</p><h2 id="workspace-tools-heading">Planning tools</h2></div>
            <span className="coming-soon-badge">Coming soon</span>
          </div>
          <div className="workspace-tool-list">
            <span>Events &amp; schedule</span><span>Guest list &amp; RSVPs</span><span>Wedding team</span><span>Expenses</span>
          </div>
        </section>
      </section>
    </main>
  );
}
