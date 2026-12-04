"use client";

import { useState, type FormEvent } from "react";
import type { WeddingEvent } from "@/lib/events/repository";

const eventSuggestions = ["Haldi", "Mehendi", "Sangeet", "Mata ki Chowki", "Wedding ceremony", "Reception", "Bidaai"];

function istDateTimeToIso(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Choose a valid event date and time.");
  return new Date(`${value}:00+05:30`).toISOString();
}

function isoToIstDateTime(value: string | null): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function formatEventDate(value: string | null): string {
  if (!value) return "Date to be confirmed";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

async function readError(response: Response): Promise<string> {
  const result = await response.json().catch(() => ({})) as { error?: string };
  return result.error ?? "We couldn’t save that event. Please try again.";
}

export default function WeddingEvents({
  workspaceSlug,
  initialEvents,
  defaultVenueName,
  defaultVenueAddress,
}: {
  workspaceSlug: string;
  initialEvents: WeddingEvent[];
  defaultVenueName: string;
  defaultVenueAddress: string;
}) {
  const [events, setEvents] = useState(initialEvents);
  const [name, setName] = useState("");
  const [startAt, setStartAt] = useState("");
  const [venueName, setVenueName] = useState(defaultVenueName);
  const [venueAddress, setVenueAddress] = useState(defaultVenueAddress);
  const [description, setDescription] = useState("");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const baseUrl = `/api/workspace/${encodeURIComponent(workspaceSlug)}/events`;

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(editingEventId ? `${baseUrl}/${encodeURIComponent(editingEventId)}` : baseUrl, {
        method: editingEventId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, startAt: istDateTimeToIso(startAt), venueName, venueAddress, description }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { event: WeddingEvent };
      setEvents((current) => (editingEventId
        ? current.map((item) => item.id === editingEventId ? result.event : item)
        : [...current, result.event]).sort((a, b) => (a.startAt ?? "").localeCompare(b.startAt ?? "")));
      resetForm();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t save that event.");
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setEditingEventId(null);
    setName("");
    setStartAt("");
    setVenueName(defaultVenueName);
    setVenueAddress(defaultVenueAddress);
    setDescription("");
  }

  function editEvent(event: WeddingEvent) {
    setEditingEventId(event.id);
    setName(event.name);
    setStartAt(isoToIstDateTime(event.startAt));
    setVenueName(event.venueName);
    setVenueAddress(event.venueAddress);
    setDescription(event.description);
    setError("");
    document.getElementById("event-create-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function removeEvent(event: WeddingEvent) {
    if (!window.confirm(`Remove “${event.name}” from the wedding schedule?`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${baseUrl}/${encodeURIComponent(event.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      setEvents((current) => current.filter((item) => item.id !== event.id));
      if (editingEventId === event.id) resetForm();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t remove that event.");
    } finally {
      setBusy(false);
    }
  }

  async function changePublication(event: WeddingEvent) {
    setBusy(true);
    setError("");
    try {
      const action = event.status === "PUBLISHED" ? "unpublish" : "publish";
      const response = await fetch(`${baseUrl}/${encodeURIComponent(event.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { event: WeddingEvent };
      setEvents((current) => current.map((item) => item.id === event.id ? result.event : item));
      setNotice(action === "publish" ? `${event.name} is published and can be included in guest invitations.` : `${event.name} is now a draft and hidden from guest invitations.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t update the event status.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="event-planner">
    <section className="admin-panel event-create-panel" aria-labelledby="event-create-heading">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">START WITH A FUNCTION</p><h2 id="event-create-heading">{editingEventId ? "Edit event" : "Plan an event"}</h2><p className="event-form-hint">Choose a suggestion or name your own event, then add when and where it will happen. New and edited events stay private drafts until you publish them.{editingEventId && events.find((item) => item.id === editingEventId)?.status === "PUBLISHED" ? " Saving edits will unpublish this event until you publish it again." : ""}</p></div></div>
      <div className="event-suggestions" aria-label="Suggested wedding events">
        {eventSuggestions.map((suggestion) => <button key={suggestion} type="button" className={name === suggestion ? "is-selected" : ""} onClick={() => setName(suggestion)}>{suggestion}</button>)}
        <button type="button" className={name === "" ? "is-custom" : ""} onClick={() => setName("")}>Custom event</button>
      </div>
      <form className="event-create-form" onSubmit={createEvent}>
        <label>Event name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Haldi ceremony" minLength={2} maxLength={100} required /></label>
        <label>Date and time <span>(IST)</span><input type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} required /></label>
        <label>Venue name <span>(optional)</span><input value={venueName} onChange={(event) => setVenueName(event.target.value)} maxLength={140} /></label>
        <label>Venue address <span>(optional)</span><input value={venueAddress} onChange={(event) => setVenueAddress(event.target.value)} maxLength={300} /></label>
        <label className="event-description-field">Notes for the event <span>(optional)</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a short note or instructions" maxLength={1200} rows={3}/></label>
        {error && <p className="wedding-task-error" role="alert">{error}</p>}
        {notice && <p className="guest-general-message" role="status">{notice}</p>}
        <div className="event-form-actions"><button className="wedding-button primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : editingEventId ? "Save changes" : "Save event"}</button>{editingEventId && <button className="event-cancel-edit" type="button" disabled={busy} onClick={resetForm}>Cancel</button>}</div>
        <p className="event-timezone-note">Event times are shown in India Standard Time (IST).</p>
      </form>
    </section>

    <section className="admin-panel event-list-panel" aria-labelledby="event-list-heading">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">YOUR CELEBRATION</p><h2 id="event-list-heading">Wedding events</h2></div><span className="wedding-task-total">{events.length} {events.length === 1 ? "event" : "events"}</span></div>
      {events.length === 0 ? <div className="admin-empty-state"><strong>Your schedule starts with one celebration</strong><p>Add a function above to start building the wedding timeline.</p></div> : <ul className="event-list">{events.map((weddingEvent) => <li key={weddingEvent.id}>
        <span className="event-date-mark" aria-hidden="true">✦</span>
        <div className="event-list-copy"><strong>{weddingEvent.name}</strong><span>{formatEventDate(weddingEvent.startAt)}</span>{(weddingEvent.venueName || weddingEvent.venueAddress) && <small>{[weddingEvent.venueName, weddingEvent.venueAddress].filter(Boolean).join(" · ")}</small>}{weddingEvent.description && <p>{weddingEvent.description}</p>}<div className="event-row-actions"><button type="button" onClick={() => editEvent(weddingEvent)}>Edit</button><button type="button" disabled={busy} onClick={() => void changePublication(weddingEvent)}>{weddingEvent.status === "PUBLISHED" ? "Unpublish" : "Publish"}</button><button type="button" className="event-remove-action" disabled={busy} onClick={() => void removeEvent(weddingEvent)}>Remove</button></div></div>
        <span className="event-status">{weddingEvent.status === "PUBLISHED" ? "Published" : "Draft"}</span>
      </li>)}</ul>}
    </section>
  </div>;
}
