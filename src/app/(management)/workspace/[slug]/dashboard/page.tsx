import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import LogoutButton from "@/components/logout-button";
import BrandLockup from "@/components/brand-lockup";

const dashboardAreas = [
  { title: "Wedding overview", detail: "Your key wedding details and planning progress." },
  { title: "Events & schedule", detail: "Plan each function, date, time, and venue." },
  { title: "Guest list & RSVPs", detail: "Organize invitees and follow responses by event." },
  { title: "Wedding team", detail: "Invite your partner and family helpers." },
  { title: "Expenses", detail: "Keep track of payments and what remains due." },
];

export default async function AdminDashboardPreview({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/dashboard`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") notFound();

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <BrandLockup href={`/workspace/${slug}`} />
        <div className="workspace-user"><span>{user.displayName}<small>Admin · Bride &amp; Groom</small></span><LogoutButton /></div>
      </header>
      <section className="workspace-content dashboard-content">
        <Link className="workspace-back-link" href={`/workspace/${slug}`}>← Wedding workspace</Link>
        <div className="dashboard-title-row">
          <div>
            <p className="auth-eyebrow">Admin dashboard · For the couple</p>
            <h1>{membership.brideName} <i>&amp;</i> {membership.groomName}</h1>
            <p className="workspace-subtitle">A clear view of your wedding plans, all in one place.</p>
          </div>
          <span className="coming-soon-badge">Coming soon</span>
        </div>
        <div className="dashboard-preview-message">
          <span className="dashboard-spark" aria-hidden="true">✦</span>
          <div><strong>Your couple dashboard is taking shape</strong><p>Your wedding workspace is ready. The planning tools will appear here as we build them.</p></div>
        </div>
        <div className="dashboard-area-grid">
          {dashboardAreas.map((area, index) => (
            <article className="dashboard-area-card" key={area.title}>
              <span className="dashboard-area-number">0{index + 1}</span>
              <span className="coming-soon-badge">Coming soon</span>
              <h2>{area.title}</h2>
              <p>{area.detail}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
