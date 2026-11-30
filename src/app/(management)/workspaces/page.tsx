import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, listManagementMemberships } from "@/lib/auth/session";
import LogoutButton from "@/components/logout-button";
import BrandLockup from "@/components/brand-lockup";

export default async function WorkspacesPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?returnTo=%2Fworkspaces");
  const memberships = await listManagementMemberships(user.id);
  if (memberships.length === 0) redirect("/onboarding");
  const coupleWedding = memberships.find((membership) => membership.role === "ADMIN");
  if (coupleWedding) redirect(`/workspace/${coupleWedding.weddingSlug}`);
  if (memberships.length === 1) redirect(`/workspace/${memberships[0].weddingSlug}`);

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <BrandLockup />
        <div className="workspace-user"><span>{user.displayName}</span><LogoutButton /></div>
      </header>
      <section className="workspace-content">
        <p className="auth-eyebrow">Your account</p>
        <h1>Weddings you help with</h1>
        <p className="workspace-subtitle">Your own wedding opens directly. Choose a couple’s workspace you’ve been invited to help manage.</p>
        <div className="workspace-list">
          {memberships.map((membership) => (
            <Link className="workspace-card" href={`/workspace/${membership.weddingSlug}`} key={membership.weddingSlug}>
              <span className="workspace-couple">{membership.brideName} <i>&amp;</i> {membership.groomName}</span>
              <span className="workspace-card-meta">{membership.role} · {membership.weddingName}</span>
              <span className="workspace-open">Open workspace →</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
