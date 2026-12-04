"use client";

import { FormEvent, useState } from "react";

export type WorkspaceAccessData = { invitations: Array<{ email: string; role: "ADMIN" | "MANAGER"; expiresAt: string }>; managers: Array<{ id: string; email: string; displayName: string }> };
type CreatedLink = { email: string; role: "ADMIN" | "MANAGER"; url: string; emailSent: boolean; localPreview: boolean };

export default function WorkspaceAccessPanel({ slug, initialData }: { slug: string; initialData: WorkspaceAccessData }) {
  const [data, setData] = useState<WorkspaceAccessData>(initialData);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "MANAGER">("ADMIN");
  const [link, setLink] = useState<CreatedLink | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const api = `/api/workspace/${encodeURIComponent(slug)}/access-invitations`;

  async function refresh() {
    const response = await fetch(api, { cache: "no-store" });
    if (!response.ok) { setMessage("Access details could not be loaded."); return; }
    setData(await response.json());
  }
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setLink(null);
    try {
      const response = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, role }) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "The invitation could not be created."); return; }
      setLink({ email, role, url: result.invitationUrl, emailSent: result.emailSent, localPreview: result.localPreview }); setEmail(""); await refresh();
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(false); }
  }
  async function revoke(target: { email?: string; role: string; userId?: string }) {
    setMessage("");
    const response = await fetch(api, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(target) });
    const result = await response.json();
    if (!response.ok) { setMessage(result.error ?? "Access could not be changed."); return; }
    setMessage(target.userId ? "Manager access removed." : "Invitation revoked."); await refresh();
  }
  async function copyLink() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link.url); setMessage("Private invitation link copied."); }
    catch { setMessage("Copy failed. Select and copy the link below."); }
  }

  return <section className="admin-panel access-panel" aria-labelledby="access-title">
    <div className="admin-panel-heading"><div><p className="admin-eyebrow">YOUR WEDDING TEAM</p><h2 id="access-title">Partner &amp; helper access</h2></div><span className="access-admin-badge">Admin controls</span></div>
    <p className="access-panel-intro">Invite your partner as the second Admin, or invite a trusted helper as a Manager. Both receive a private link and must sign in with the invited email.</p>
    <form className="access-invite-form" onSubmit={invite}>
      <label>Email address<input type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></label>
      <label>Role<select value={role} onChange={(event) => setRole(event.target.value as "ADMIN" | "MANAGER")}><option value="ADMIN">Partner · second Admin</option><option value="MANAGER">Helper · Manager</option></select></label>
      <button className="admin-event-cta" type="submit" disabled={busy}>{busy ? "Creating link…" : "Create invitation link"}</button>
    </form>
    {link && <div className="access-created-link"><strong>{link.role === "ADMIN" ? "Partner" : "Manager"} link ready for {link.email}</strong><span>{link.emailSent ? "Email sent too." : link.localPreview ? "Local preview links are for this device. Email delivery starts after deployment with a public HTTPS URL." : "Email delivery is unavailable; share this link directly."} Expires in seven days.</span><div><input aria-label="Private invitation link" readOnly value={link.url}/><button type="button" onClick={copyLink}>Copy link</button></div></div>}
    {message && <p className="access-message" role="status">{message}</p>}
    <div className="access-list-columns"><div><h3>Pending invitations</h3>{data.invitations.length ? <ul>{data.invitations.map((item) => <li key={`${item.email}-${item.role}`}><span><strong>{item.email}</strong><small>{item.role === "ADMIN" ? "Partner · Admin" : "Helper · Manager"}</small></span><button type="button" onClick={() => void revoke(item)}>Revoke</button></li>)}</ul> : <p>No pending invitations.</p>}</div><div><h3>Managers</h3>{data.managers.length ? <ul>{data.managers.map((manager) => <li key={manager.id}><span><strong>{manager.displayName}</strong><small>{manager.email}</small></span><button type="button" onClick={() => void revoke({ role: "MANAGER", userId: manager.id })}>Remove</button></li>)}</ul> : <p>No helpers have joined yet.</p>}</div></div>
  </section>;
}
