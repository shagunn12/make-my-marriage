"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import BrandLockup from "@/components/brand-lockup";
import LogoutButton from "@/components/logout-button";
import WeddingTasks from "@/components/wedding-tasks";
import type { WorkspaceAccessData } from "@/lib/access/types";
import type { WeddingEvent } from "@/lib/events/repository";
import type { WeddingTask } from "@/lib/tasks/repository";
import type { ExpenseSummary } from "@/lib/expenses/types";

type IconName = "dashboard" | "tasks" | "calendar" | "guests" | "rsvp" | "gallery" | "vendors" | "expenses" | "people" | "settings" | "search" | "bell" | "location" | "arrow" | "menu";
type AdminDashboardWedding = {
  role: "ADMIN";
  weddingName: string;
  weddingSlug: string;
  brideName: string;
  groomName: string;
  weddingDate: string;
  venueName: string;
  venueAddress: string;
};
type AdminGuestSummary = { invited: number; total: number; replies: number; totalEventInvitations: number; confirmed: number };
export type WorkspaceRole = "ADMIN" | "MANAGER";
export type WorkspaceItem = "Dashboard" | "Tasks" | "Events & schedule" | "Guests & RSVPs" | "Expenses" | "People & access" | "Wedding settings" | "Gallery" | "Vendors";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const paths: Record<IconName, ReactNode> = {
    dashboard: <><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>,
    tasks: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="m8 9 1.5 1.5L12 8m1 2h3m-8 5 1.5 1.5L12 14m1 2h3"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    guests: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 14a5 5 0 0 1 3 4.6V20"/></>,
    rsvp: <><path d="M4 5h16v14H4zM8 10l2.5 2.5L16 7"/><path d="M8 16h8"/></>,
    gallery: <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></>,
    vendors: <><path d="M3 9h18l-2 11H5L3 9ZM2 9l2-5h16l2 5M9 9v3m6-3v3"/></>,
    expenses: <><circle cx="12" cy="12" r="9"/><path d="M16 8.5c-.7-1-1.9-1.5-3.4-1.5-1.7 0-2.8.8-2.8 2s1 1.8 2.8 2.2l.8.2c1.8.4 2.8 1 2.8 2.3 0 1.4-1.3 2.3-3.2 2.3-1.7 0-3-.6-3.8-1.8M12 5v14"/></>,
    people: <><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1m1-5a4.5 4.5 0 0 1 5 4v1"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.7Z"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    location: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const navigation: { label: WorkspaceItem | "Gallery" | "Vendors"; icon: IconName; href: string; adminOnly?: boolean; available?: boolean }[] = [
  { label: "Dashboard", icon: "dashboard", href: "dashboard", adminOnly: true, available: true },
  { label: "Tasks", icon: "tasks", href: "tasks", adminOnly: true, available: true },
  { label: "Events & schedule", icon: "calendar", href: "events", available: true },
  { label: "Guests & RSVPs", icon: "rsvp", href: "guests", available: true },
  { label: "Expenses", icon: "expenses", href: "expenses", available: true },
  { label: "People & access", icon: "people", href: "people", adminOnly: true, available: true },
  { label: "Wedding settings", icon: "settings", href: "settings", adminOnly: true, available: true },
  { label: "Gallery", icon: "gallery", href: "gallery", available: true },
  { label: "Vendors", icon: "vendors", href: "vendors", available: true },
];

function formatDate(value: string) {
  if (!value) return "Date not set";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function formatRupees(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);
}

export function WorkspaceNavigation({ weddingSlug, activeItem, role, mobile = false, onNavigate }: { weddingSlug: string; activeItem: WorkspaceItem; role: WorkspaceRole; mobile?: boolean; onNavigate?: () => void }) {
  return <nav className={mobile ? "admin-nav admin-nav-mobile" : "admin-nav"} aria-label="Wedding workspace">
    {navigation.filter((item) => !item.adminOnly || role === "ADMIN").map((item) => item.available ? <Link key={item.label} className={`admin-nav-item${item.label === activeItem ? " is-active" : ""}`} href={`/workspace/${weddingSlug}/${item.href}`} aria-current={item.label === activeItem ? "page" : undefined} onClick={onNavigate}><Icon name={item.icon}/><span>{item.label}</span></Link> : <span key={item.label} className="admin-nav-item is-disabled" aria-disabled="true" title="Coming soon"><Icon name={item.icon}/><span>{item.label}</span><small>Soon</small></span>)}
  </nav>;
}

export function WorkspaceBottomNavigation({ weddingSlug, activeItem, role }: { weddingSlug: string; activeItem: WorkspaceItem; role: WorkspaceRole }) {
  const items: { label: string; icon: IconName; href: string; activeFor: WorkspaceItem[]; adminOnly?: boolean }[] = [
    { label: "Home", icon: "dashboard", href: "dashboard", activeFor: ["Dashboard"], adminOnly: true },
    { label: "Tasks", icon: "tasks", href: "tasks", activeFor: ["Tasks"], adminOnly: true },
    { label: "Events", icon: "calendar", href: "events", activeFor: ["Events & schedule"] },
    { label: "Guests", icon: "guests", href: "guests", activeFor: ["Guests & RSVPs"] },
    { label: "Expenses", icon: "expenses", href: "expenses", activeFor: ["Expenses"] },
    { label: "Gallery", icon: "gallery", href: "gallery", activeFor: ["Gallery"] },
  ];
  return <nav className="admin-bottom-nav" aria-label="Quick navigation">{items.filter((item) => !item.adminOnly || role === "ADMIN").map((item) => {
    const active = item.activeFor.includes(activeItem);
    return <Link key={item.label} className={active ? "is-active" : ""} href={`/workspace/${weddingSlug}/${item.href}`} aria-current={active ? "page" : undefined}><Icon name={item.icon}/><span>{item.label}</span></Link>;
  })}</nav>;
}

export function WorkspacePageShell({ weddingSlug, brideName, groomName, userName, role, activeItem, children }: { weddingSlug: string; brideName: string; groomName: string; userName: string; role: WorkspaceRole; activeItem: WorkspaceItem; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const couple = `${brideName} & ${groomName}`;
  return <main className="admin-dashboard tasks-workspace">
    <aside className="admin-sidebar"><div className="admin-brand"><BrandLockup/><span>WEDDING WORKSPACE</span></div><p className="admin-nav-caption">YOUR WORKSPACE</p><WorkspaceNavigation weddingSlug={weddingSlug} activeItem={activeItem} role={role}/><div className="admin-sidebar-bottom"><div className="admin-sidebar-couple"><span className="admin-avatar-mark">{brideName.slice(0,1)}{groomName.slice(0,1)}</span><span><strong>{couple}</strong><small>{role === "ADMIN" ? "Admin workspace" : "Manager workspace"}</small></span></div></div></aside>
    {menuOpen && <button className="admin-drawer-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}
    {menuOpen && <aside className="admin-mobile-drawer is-open" aria-label="Mobile workspace menu"><div className="admin-brand"><BrandLockup/><button className="admin-icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu">×</button></div><p className="admin-nav-caption">YOUR WORKSPACE</p><WorkspaceNavigation weddingSlug={weddingSlug} activeItem={activeItem} role={role} mobile onNavigate={() => setMenuOpen(false)}/><div className="admin-sidebar-bottom"><div className="admin-sidebar-couple"><span className="admin-avatar-mark">{brideName.slice(0,1)}{groomName.slice(0,1)}</span><span><strong>{couple}</strong><small>{role === "ADMIN" ? "Admin workspace" : "Manager workspace"}</small></span></div><LogoutButton/></div></aside>}
    <div className="admin-main"><header className="admin-topbar"><button className="admin-icon-button admin-menu-button" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Icon name="menu"/></button><div className="admin-breadcrumb"><span>YOUR WORKSPACE</span><b>/</b><strong>{activeItem}</strong></div><div className="admin-top-actions"><span className="admin-user"><span className="admin-user-avatar">{userName.slice(0,1).toUpperCase()}</span><span><strong>{userName}</strong><small>{role}</small></span></span><LogoutButton/></div></header><div className="admin-content">{children}</div></div>
    <WorkspaceBottomNavigation weddingSlug={weddingSlug} activeItem={activeItem} role={role}/>
  </main>;
}

export default function AdminDashboard({ userName, wedding, initialTasks, initialEvents, guestSummary, accessOverview, expenseSummary }: { userName: string; wedding: AdminDashboardWedding; initialTasks: WeddingTask[]; initialEvents: WeddingEvent[]; guestSummary: AdminGuestSummary; accessOverview: WorkspaceAccessData; expenseSummary: ExpenseSummary }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const couple = `${wedding.brideName} & ${wedding.groomName}`;
  const place = [wedding.venueName, wedding.venueAddress].filter(Boolean).join(" · ") || "Venue details to be added";

  return <main className="admin-dashboard" id="dashboard">
    <aside className="admin-sidebar">
      <div className="admin-brand"><BrandLockup/><span>WEDDING WORKSPACE</span></div>
      <p className="admin-nav-caption">YOUR WORKSPACE</p>
      <WorkspaceNavigation weddingSlug={wedding.weddingSlug} activeItem="Dashboard" role="ADMIN"/>
      <div className="admin-sidebar-bottom">
        <div className="admin-sidebar-couple"><span className="admin-avatar-mark">{wedding.brideName.slice(0,1)}{wedding.groomName.slice(0,1)}</span><span><strong>{couple}</strong><small>Admin workspace</small></span></div>
      </div>
    </aside>

    {menuOpen && <button className="admin-drawer-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}
    {menuOpen && <aside className="admin-mobile-drawer is-open" aria-label="Mobile workspace menu">
      <div className="admin-brand"><BrandLockup/><button className="admin-icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu">×</button></div>
      <p className="admin-nav-caption">YOUR WORKSPACE</p><WorkspaceNavigation weddingSlug={wedding.weddingSlug} activeItem="Dashboard" role="ADMIN" mobile onNavigate={() => setMenuOpen(false)}/>
      <div className="admin-sidebar-bottom"><div className="admin-sidebar-couple"><span className="admin-avatar-mark">{wedding.brideName.slice(0,1)}{wedding.groomName.slice(0,1)}</span><span><strong>{couple}</strong><small>Admin workspace</small></span></div><LogoutButton/></div>
    </aside>}

    <div className="admin-main">
      <header className="admin-topbar">
        <button className="admin-icon-button admin-menu-button" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Icon name="menu"/></button>
        <div className="admin-breadcrumb"><span>YOUR WORKSPACE</span><b>/</b><strong>Dashboard</strong></div>
        <div className="admin-top-actions"><button className="admin-icon-button admin-search-button" aria-label="Search (coming soon)" disabled><Icon name="search"/></button><button className="admin-icon-button" aria-label="Notifications (coming soon)" disabled><Icon name="bell"/></button><span className="admin-top-divider"/><span className="admin-user"><span className="admin-user-avatar">{userName.slice(0,1).toUpperCase()}</span><span><strong>{userName}</strong><small>ADMIN</small></span></span><LogoutButton/></div>
      </header>

      <div className="admin-content">
        <section className="admin-welcome-row">
          <div><p className="admin-eyebrow">YOUR WEDDING AT A GLANCE</p><h1>{couple}</h1><p className="admin-wedding-meta"><span><Icon name="calendar" size={16}/>{formatDate(wedding.weddingDate)}</span><i/><span><Icon name="location" size={16}/>{place}</span></p></div>
          <div className="admin-header-actions"><Link className="admin-plan-event-link" href={`/workspace/${wedding.weddingSlug}/events`}>Plan an event</Link><button className="admin-outline-action" disabled title="Announcements are coming soon">Share an update <span>Coming soon</span></button></div>
        </section>

        <section className="admin-stat-grid" aria-label="Planning overview">
          <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="guests"/></span><span className="admin-stat-label">GUESTS INVITED</span><strong>{guestSummary.invited}</strong><small>{guestSummary.total} {guestSummary.total === 1 ? "guest" : "guests"} in your list</small></article>
          <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="rsvp"/></span><span className="admin-stat-label">RSVP PROGRESS</span><strong>{guestSummary.replies} / {guestSummary.totalEventInvitations}</strong><small>Function replies received</small></article>
          <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="people"/></span><span className="admin-stat-label">CONFIRMED GUESTS</span><strong>{guestSummary.confirmed}</strong><small>Across accepted functions</small></article>
          <article className="admin-stat-card admin-expense-stat"><span className="admin-stat-icon"><Icon name="expenses"/></span><span className="admin-stat-label">AMOUNT PENDING</span><strong>{formatRupees(expenseSummary.totalPendingPaise)}</strong><small>{formatRupees(expenseSummary.totalPaidPaise)} paid · {expenseSummary.expenseCount} recorded</small><Link href={`/workspace/${wedding.weddingSlug}/expenses`}>View expenses <Icon name="arrow" size={13}/></Link></article>
        </section>

        <section className="admin-dashboard-grid">
          <article className="admin-panel admin-events-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">THE CELEBRATION</p><h2>Upcoming functions</h2></div><Link href={`/workspace/${wedding.weddingSlug}/events`} className="admin-text-action">View schedule <Icon name="arrow" size={15}/></Link></div>{initialEvents.length === 0 ? <div className="admin-empty-state"><span className="admin-empty-icon"><Icon name="calendar" size={23}/></span><strong>Your wedding functions will live here</strong><p>Add ceremonies, dates, times, and venues to build your wedding timeline.</p><Link href={`/workspace/${wedding.weddingSlug}/events`} className="admin-event-cta">Plan your first event <Icon name="arrow" size={14}/></Link></div> : <ul className="admin-upcoming-events">{initialEvents.slice(0, 3).map((event) => <li key={event.id}><span className="event-date-mark" aria-hidden="true">✦</span><span><strong>{event.name}</strong><small>{event.startAt ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(event.startAt)) : "Date to be confirmed"}</small></span></li>)}</ul>}</article>
          <article className="admin-panel admin-participation-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">YOUR PEOPLE</p><h2>Guest participation</h2></div><Link href={`/workspace/${wedding.weddingSlug}/guests`} className="admin-text-action">Guest list <Icon name="arrow" size={15}/></Link></div><div className="admin-participation-empty"><div className="admin-ring" aria-hidden="true"><span>{guestSummary.replies}</span></div><p>{guestSummary.total === 0 ? "Add guests and send their personal invitations to start collecting replies." : `${guestSummary.replies} replies across ${guestSummary.totalEventInvitations} function invitations. ${guestSummary.confirmed} guest places are confirmed so far.`}</p>{guestSummary.total === 0 && <Link href={`/workspace/${wedding.weddingSlug}/guests`} className="admin-event-cta">Add your guests <Icon name="arrow" size={14}/></Link>}</div></article>
          <WeddingTasks workspaceSlug={wedding.weddingSlug} initialTasks={initialTasks} mode="preview"/>
        </section>
        <Link className="admin-panel admin-access-summary" href={`/workspace/${wedding.weddingSlug}/people`}><div><p className="admin-eyebrow">YOUR WEDDING TEAM</p><h2>People &amp; access</h2><p>{accessOverview.managers.length} {accessOverview.managers.length === 1 ? "Manager" : "Managers"} · {accessOverview.invitations.length} pending {accessOverview.invitations.length === 1 ? "invitation" : "invitations"}</p></div><span>Manage access <Icon name="arrow" size={15}/></span></Link>
        <footer className="admin-dashboard-footer"><span>MAKE MY MARRIAGE</span><span>Made for planning this celebration together.</span></footer>
      </div>
      <WorkspaceBottomNavigation weddingSlug={wedding.weddingSlug} activeItem="Dashboard" role="ADMIN"/>
    </div>
  </main>;
}
