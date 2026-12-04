import Link from "next/link";
import AccountNavigation from "@/components/account-navigation";
import { getAuthenticatedUser, listManagementMemberships } from "@/lib/auth/session";
import BrandLockup from "@/components/brand-lockup";

const planningAreas = [
  {
    number: "01",
    title: "Shape your celebration",
    description: "Bring your wedding functions, dates, venues, and plans together in one shared workspace.",
  },
  {
    number: "02",
    title: "Plan the guest experience",
    description: "Organize your guest list, send personal invitations, and follow RSVPs across each function.",
  },
  {
    number: "03",
    title: "Coordinate as a family",
    description: "Plan together as a couple, then invite trusted family helpers as Managers when you’re ready.",
  },
];

export default function WeddingLandingPage() {
  return <PlatformLandingPage />;
}

async function PlatformLandingPage() {
  let startHref = "/signup";
  let startLabel = "Create your wedding";
  try {
    const user = await getAuthenticatedUser();
    if (user) {
      const memberships = await listManagementMemberships(user.id);
      const coupleWedding = memberships.find((membership) => membership.role === "ADMIN");
      const primaryMembership = coupleWedding ?? (memberships.length === 1 ? memberships[0] : undefined);
      startHref = memberships.length === 0 ? "/onboarding" : primaryMembership ? primaryMembership.role === "ADMIN" ? `/workspace/${primaryMembership.weddingSlug}/dashboard` : `/workspace/${primaryMembership.weddingSlug}` : "/workspaces";
      startLabel = memberships.length === 0 ? "Continue wedding setup" : primaryMembership ? "Open your wedding workspace" : "Open weddings I help with";
    }
  } catch {
    // Keep the public marketing page available if the account database is unavailable.
  }

  return (
    <main className="platform-page">
      <header className="wedding-header platform-header">
        <BrandLockup />
        <AccountNavigation />
      </header>

      <section className="platform-hero">
        <div className="platform-hero-content">
          <p className="wedding-kicker"><i />A shared space for your celebration<i /></p>
          <h1>Plan your wedding,<br /><em>together.</em></h1>
          <p className="platform-lede">From the first celebration you imagine to the last guest RSVP, keep your plans and people in one thoughtful workspace.</p>
          <div className="hero-ctas">
            <Link className="wedding-button primary-button" href={startHref}>{startLabel} <span aria-hidden="true">→</span></Link>
            <Link className="wedding-button secondary-button" href="#planning">Explore the workspace</Link>
          </div>
          <p className="platform-note">Made for couples. Ready for the people helping them.</p>
        </div>
        <div className="platform-hero-art" aria-hidden="true">
          <div className="platform-art-arch"><span>✦</span></div>
          <div className="platform-wedding-photo platform-wedding-photo-main" role="img" aria-label="Wedding couple celebrating together" />
          <div className="platform-wedding-photo platform-wedding-photo-detail" role="img" aria-label="Warmly decorated wedding celebration" />
          <div className="platform-photo-caption"><span>YOUR WEDDING, TOGETHER</span><strong>Imagine it. Plan it. <i>Celebrate it.</i></strong></div>
          <span className="platform-art-spark platform-art-spark-one">✧</span>
          <span className="platform-art-spark platform-art-spark-two">◇</span>
        </div>
      </section>

      <section className="platform-planning" id="planning">
        <div className="platform-section-heading">
          <p className="wedding-kicker">A private workspace for every couple</p>
          <h2>Everything starts with your plans.</h2>
          <p>Create a private space for your wedding, then bring in your partner, family helpers, and guests in the right way.</p>
        </div>
        <div className="platform-feature-grid">
          {planningAreas.map((item) => (
            <article className="platform-feature" key={item.number}>
              <span>{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
        <div className="platform-roles">
          <span><b>Admins</b> · The bride and groom</span>
          <span><b>Managers</b> · Helpers invited by the couple</span>
          <span><b>Guests</b> · Join through their personal invitation</span>
        </div>
      </section>

      <footer className="platform-footer">
        <strong>Make My Marriage <span>•</span></strong>
        <span>A calmer way to plan the day you’ll remember.</span>
      </footer>
    </main>
  );
}
