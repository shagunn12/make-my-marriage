import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import BrandLockup from "@/components/brand-lockup";
import LogoutButton from "@/components/logout-button";
import WeddingTasks from "@/components/wedding-tasks";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { listWeddingTasks } from "@/lib/tasks/repository";

export default async function WeddingTasksPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/tasks`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership || membership.role !== "ADMIN") notFound();
  const tasks = await listWeddingTasks(membership.weddingId);

  return <main className="tasks-route-page">
    <header className="tasks-route-header">
      <BrandLockup href={`/workspace/${slug}/dashboard`}/>
      <div className="tasks-route-account"><span><strong>{user.displayName}</strong><small>ADMIN · {membership.brideName} &amp; {membership.groomName}</small></span><LogoutButton/></div>
    </header>
    <div className="tasks-route-content">
      <Link className="tasks-route-back" href={`/workspace/${slug}/dashboard`}>← Dashboard</Link>
      <div className="tasks-route-intro"><p className="admin-eyebrow">PLAN IT TOGETHER</p><h1>Your wedding plan, one task at a time.</h1><p>Keep the next steps for your celebration clear and shared between you.</p></div>
      <WeddingTasks workspaceSlug={slug} initialTasks={tasks}/>
    </div>
  </main>;
}
