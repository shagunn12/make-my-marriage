import { notFound, redirect } from "next/navigation";
import { WorkspacePageShell } from "@/components/admin-dashboard";
import WeddingVendors from "@/components/wedding-vendors";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";

export default async function WeddingVendorsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/vendors`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) notFound();

  return <WorkspacePageShell weddingSlug={slug} brideName={membership.brideName} groomName={membership.groomName} userName={user.displayName} role={membership.role} activeItem="Vendors">
    <div className="tasks-route-intro"><p className="admin-eyebrow">FIND YOUR WEDDING TEAM</p><h1>Meet the people behind the day.</h1><p>Explore wedding services around your saved venue and contact the businesses that feel right for you.</p></div>
    <WeddingVendors slug={slug} venueName={membership.venueName} venueAddress={membership.venueAddress} configured={Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim())}/>
  </WorkspacePageShell>;
}
