import { notFound, redirect } from "next/navigation";
import BrandLockup from "@/components/brand-lockup";
import LogoutButton from "@/components/logout-button";
import { WorkspaceBottomNavigation, WorkspaceNavigation } from "@/components/admin-dashboard";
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

  return <main className="admin-dashboard tasks-workspace">
    <aside className="admin-sidebar">
      <div className="admin-brand"><BrandLockup/><span>WEDDING WORKSPACE</span></div>
      <p className="admin-nav-caption">YOUR WORKSPACE</p>
      <WorkspaceNavigation weddingSlug={slug} activeItem="Tasks" role={membership.role}/>
      <div className="admin-sidebar-bottom">
        <div className="admin-sidebar-couple"><span className="admin-avatar-mark">{membership.brideName.slice(0, 1)}{membership.groomName.slice(0, 1)}</span><span><strong>{membership.brideName} &amp; {membership.groomName}</strong><small>Admin workspace</small></span></div>
      </div>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb"><span>YOUR WORKSPACE</span><b>/</b><strong>Tasks</strong></div>
        <div className="admin-top-actions"><span className="admin-user"><span className="admin-user-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span><strong>{user.displayName}</strong><small>ADMIN</small></span></span><LogoutButton/></div>
      </header>
      <div className="admin-content">
        <div className="tasks-route-intro"><p className="admin-eyebrow">PLAN IT TOGETHER</p><h1>Your wedding plan, one task at a time.</h1><p>Keep the next steps for your celebration clear and shared between you.</p></div>
        <WeddingTasks workspaceSlug={slug} initialTasks={tasks}/>
      </div>
    </div>
    <WorkspaceBottomNavigation weddingSlug={slug} activeItem="Tasks" role={membership.role}/>
  </main>;
}
