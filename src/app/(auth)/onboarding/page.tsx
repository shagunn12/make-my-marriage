import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, listManagementMemberships } from "@/lib/auth/session";
import CreateWeddingForm from "./create-wedding-form";
import LogoutButton from "@/components/logout-button";

export default async function OnboardingPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?returnTo=%2Fonboarding");
  const memberships = await listManagementMemberships(user.id);
  const coupleWedding = memberships.find((membership) => membership.role === "ADMIN");
  if (coupleWedding) redirect(`/workspace/${coupleWedding.weddingSlug}`);

  return (
    <main className="auth-page">
      <Link className="auth-back-link" href="/">← Back to Make My Marriage</Link>
      <section className="auth-card setup-card" aria-labelledby="setup-title">
        <div className="auth-ornament" aria-hidden="true">✦</div>
        <p className="auth-eyebrow">Your wedding starts here</p>
        <h1 id="setup-title">Create your wedding</h1>
        <p className="auth-intro">Add the couple and celebration details to create your one private wedding website and planning workspace.</p>
        <CreateWeddingForm />
        <p className="auth-security-note">Signed in as {user.displayName}. Your account name stays separate from the couple’s names.</p>
        <div className="onboarding-signout"><span>Wrong account?</span><LogoutButton /></div>
      </section>
    </main>
  );
}
