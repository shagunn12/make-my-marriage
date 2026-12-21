import { notFound, redirect } from "next/navigation";
import { WorkspacePageShell } from "@/components/admin-dashboard";
import WeddingExpenses from "@/components/wedding-expenses";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { getWeddingExpenseSummary, listWeddingExpenses } from "@/lib/expenses/repository";

export default async function WeddingExpensesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/expenses`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) notFound();
  const [expensePage, summary] = await Promise.all([
    listWeddingExpenses(membership.weddingId),
    getWeddingExpenseSummary(membership.weddingId),
  ]);
  return <WorkspacePageShell weddingSlug={slug} brideName={membership.brideName} groomName={membership.groomName} userName={user.displayName} role={membership.role} activeItem="Expenses">
    <div className="tasks-route-intro"><p className="admin-eyebrow">PLAN YOUR WEDDING COSTS</p><h1>Keep every payment in view.</h1><p>Record actual wedding costs, payments made, and what is still pending. No budget assumptions.</p></div>
    <WeddingExpenses slug={slug} initialExpenses={expensePage.expenses} initialSummary={summary} initialHasMore={expensePage.hasMore} initialNextOffset={expensePage.nextOffset}/>
  </WorkspacePageShell>;
}
