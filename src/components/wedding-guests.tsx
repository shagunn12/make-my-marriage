"use client";

import { useState, type FormEvent } from "react";
import type { WeddingEvent } from "@/lib/events/repository";
import type { WeddingGuest } from "@/lib/guests/repository";

type Delivery = "sent" | "failed";

async function responseError(response: Response) {
  const result = await response.json().catch(() => ({})) as { error?: string };
  return result.error ?? "We couldn’t complete that request. Please try again.";
}

function invitationLabel(status: WeddingGuest["invitationStatus"]) {
  return status === "SENT" ? "Email sent" : status === "FAILED" ? "Email needs attention" : "Not sent";
}

export default function WeddingGuests({ workspaceSlug, initialGuests, events }: { workspaceSlug: string; initialGuests: WeddingGuest[]; events: WeddingEvent[] }) {
  const [guests, setGuests] = useState(initialGuests);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [partySize, setPartySize] = useState(1);
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const baseUrl = `/api/workspace/${encodeURIComponent(workspaceSlug)}/guests`;

  async function addGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    setInviteUrl("");
    setDelivery(null);
    try {
      const response = await fetch(baseUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, partySize, eventIds: selectedEvents }) });
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { guest: WeddingGuest };
      setGuests((current) => [...current, result.guest].sort((a, b) => a.name.localeCompare(b.name)));
      setNotice(`${result.guest.name} is on your guest list. Send their personal invitation when you’re ready.`);
      setName("");
      setEmail("");
      setPartySize(1);
      setSelectedEvents([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t add this guest.");
    } finally {
      setBusy(false);
    }
  }

  async function sendInvitation(guest: WeddingGuest) {
    setBusy(true);
    setError("");
    setNotice("");
    setInviteUrl("");
    setDelivery(null);
    setCopied(false);
    try {
      const response = await fetch(`${baseUrl}/${encodeURIComponent(guest.id)}/send`, { method: "POST" });
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { delivery: Delivery; invitationUrl: string };
      setInviteUrl(result.invitationUrl);
      setDelivery(result.delivery);
      setGuests((current) => current.map((item) => item.id === guest.id ? { ...item, invitationStatus: result.delivery === "sent" ? "SENT" : "FAILED" } : item));
      setNotice(result.delivery === "sent" ? `Personal invitation email sent to ${guest.email}.` : `Resend couldn’t confirm delivery to ${guest.email}. You can copy and share the personal link below.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t send this invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setError("Your browser couldn’t copy the link. Select and copy it manually.");
    }
  }

  async function removeGuest(guest: WeddingGuest) {
    if (!window.confirm(`Remove ${guest.name} from this wedding and revoke their invitation link?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${baseUrl}/${encodeURIComponent(guest.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseError(response));
      setGuests((current) => current.filter((item) => item.id !== guest.id));
      setInviteUrl("");
      setDelivery(null);
      setNotice(`${guest.name} was removed. Their invitation link has been revoked.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t remove this guest.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="guest-management-grid">
    {error && <p className="guest-general-message is-error" role="alert">{error}</p>}
    {notice && !delivery && <p className="guest-general-message" role="status">{notice}</p>}
    <section className="admin-panel guest-create-panel" aria-labelledby="guest-create-heading">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">INVITE YOUR PEOPLE</p><h2 id="guest-create-heading">Add a guest</h2><p className="event-form-hint">Save a guest and choose which functions they’re invited to. Email is sent only when you press Send invitation.</p></div></div>
      {events.length === 0 ? <div className="admin-empty-state"><strong>Publish an event first</strong><p>Only published functions can be selected for guest invitations or receive RSVPs.</p></div> : <form className="guest-create-form" onSubmit={addGuest}>
        <label>Guest name<input autoComplete="name" value={name} onChange={(change) => setName(change.target.value)} minLength={2} maxLength={100} required placeholder="e.g. Priya Sharma" /></label>
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(change) => setEmail(change.target.value)} maxLength={254} required placeholder="priya@example.com" /></label>
        <label>Party size, including the guest<select value={partySize} onChange={(change) => setPartySize(Number(change.target.value))}>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} {value === 1 ? "person" : "people"}</option>)}</select></label>
        <fieldset className="guest-event-choices"><legend>Invite them to these functions</legend>{events.map((event) => <label key={event.id}><input type="checkbox" checked={selectedEvents.includes(event.id)} onChange={(change) => setSelectedEvents((current) => change.target.checked ? [...current, event.id] : current.filter((id) => id !== event.id))}/><span>{event.name}</span></label>)}</fieldset>
        <button className="wedding-button primary-button" type="submit" disabled={busy || selectedEvents.length === 0}>{busy ? "Saving…" : "Add guest"}</button>
      </form>}
      {notice && delivery && <div className={`guest-delivery-notice${delivery === "failed" ? " is-failed" : ""}`} role="status"><p>{notice}</p><label>Personal invitation link<input readOnly value={inviteUrl}/></label><button type="button" onClick={() => void copyLink()}>{copied ? "Copied" : "Copy link"}</button></div>}
    </section>

    <section className="admin-panel guest-list-panel" aria-labelledby="guest-list-heading">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">YOUR WEDDING PEOPLE</p><h2 id="guest-list-heading">Guest list</h2></div><span className="wedding-task-total">{guests.length} {guests.length === 1 ? "guest" : "guests"}</span></div>
      {guests.length === 0 ? <div className="admin-empty-state"><strong>Your guest list starts here</strong><p>Add the people you’d like to celebrate with, then send their personal invitations.</p></div> : <ul className="wedding-guest-list">{guests.map((guest) => <li key={guest.id}>
        <span className="guest-avatar-mark" aria-hidden="true">{guest.name.trim().slice(0, 1).toUpperCase()}</span>
        <div className="wedding-guest-copy"><strong>{guest.name}</strong><span>{guest.email}</span><small>Up to {guest.partySize} {guest.partySize === 1 ? "guest" : "guests"} · {guest.events.length} {guest.events.length === 1 ? "published function" : "published functions"}</small><span className="guest-event-summary">{guest.events.map((item) => item.name).join(" · ") || "No published functions assigned"}</span></div>
        <div className="guest-invite-actions"><span className={`guest-delivery-status ${guest.invitationStatus.toLowerCase()}`}>{invitationLabel(guest.invitationStatus)}</span><button type="button" disabled={busy || guest.events.length === 0} title={guest.events.length === 0 ? "Assign a published event before sending" : undefined} onClick={() => void sendInvitation(guest)}>{guest.events.length === 0 ? "Publish an event first" : guest.invitationStatus === "SENT" ? "Resend" : "Send invitation"}</button><button type="button" className="guest-remove-button" disabled={busy} onClick={() => void removeGuest(guest)}>Remove</button></div>
      </li>)}</ul>}
      <p className="guest-list-footnote">Guests don’t need accounts. Their personal link shows only the functions selected for them.</p>
    </section>
  </div>;
}
