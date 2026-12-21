import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import AdminDashboard from "@/components/admin-dashboard";
import { listWeddingTasks } from "@/lib/tasks/repository";
import { listPublishedWeddingEvents } from "@/lib/events/repository";
import { getGuestSummary } from "@/lib/guests/repository";
import { getWorkspaceAccessOverview } from "@/lib/access/overview";
import { getWeddingExpenseSummary } from "@/lib/expenses/repository";

export default async function AdminDashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/dashboard`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") notFound();

  const weddingDetails = {
    role: membership.role,
    weddingName: membership.weddingName,
    weddingSlug: membership.weddingSlug,
    brideName: membership.brideName,
    groomName: membership.groomName,
    weddingDate: membership.weddingDate,
    venueName: membership.venueName,
    venueAddress: membership.venueAddress,
  };
  const [tasks, events, guestSummary, accessOverview, expenseSummary] = await Promise.all([
    listWeddingTasks(membership.weddingId),
    listPublishedWeddingEvents(membership.weddingId),
    getGuestSummary(membership.weddingId),
    getWorkspaceAccessOverview(membership.weddingId),
    getWeddingExpenseSummary(membership.weddingId),
  ]);

  return <AdminDashboard userName={user.displayName} wedding={weddingDetails} initialTasks={tasks} initialEvents={events} guestSummary={guestSummary} accessOverview={accessOverview} expenseSummary={expenseSummary} />;
}
