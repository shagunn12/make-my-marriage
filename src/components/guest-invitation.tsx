"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Invitation = {
  guest: { id: string; name: string; partySize: number };
  wedding: { name: string; brideName: string; groomName: string; weddingDate: string; venueName: string; venueAddress: string };
  events: Array<{ id: string; name: string; startAt: string | null; venueName: string; venueAddress: string; description: string; rsvpStatus: "PENDING" | "ATTENDING" | "DECLINED"; attendanceCount: number | null }>;
};

function eventDate(value: string | null) {
  if (!value) return "Date to be confirmed";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

export default function GuestInvitation({ token, invitation }: { token?: string; invitation: Invitation }) {
  const router = useRouter();
  const [replies, setReplies] = useState<Record<string, { status: "ATTENDING" | "DECLINED"; attendanceCount: number }>>(() => Object.fromEntries(invitation.events.map((event) => [event.id, { status: event.rsvpStatus === "DECLINED" ? "DECLINED" : "ATTENDING", attendanceCount: event.attendanceCount ?? 1 }])));
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [sessionReady, setSessionReady] = useState(!token);
  const couple = [invitation.wedding.brideName, invitation.wedding.groomName].filter(Boolean).join(" & ") || invitation.wedding.name;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void fetch("/api/public/invitation/exchange", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
    }).then(async (response) => {
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(result.error ?? "We couldn’t open this invitation.");
      }
      if (!cancelled) {
        setSessionReady(true);
        router.replace("/invitation/view");
      }
    }).catch((caught: unknown) => {
      if (!cancelled) setError(caught instanceof Error ? caught.message : "We couldn’t open this invitation.");
    });
    return () => { cancelled = true; };
  }, [token, router]);

  async function saveReply(eventId: string) {
    const reply = replies[eventId];
    if (!reply) return;
    setBusyId(eventId);
    setError("");
    setSaved((current) => ({ ...current, [eventId]: false }));
    try {
      const response = await fetch("/api/public/invitation/rsvp", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, status: reply.status, attendanceCount: reply.attendanceCount }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(result.error ?? "We couldn’t save your reply.");
      }
      setSaved((current) => ({ ...current, [eventId]: true }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t save your reply.");
    } finally {
      setBusyId(null);
    }
  }

  return <section className="guest-invitation-content">
    <p className="wedding-kicker">A CELEBRATION WITH THE PEOPLE WE LOVE</p>
    <h1>{couple}</h1>
    <p className="guest-invitation-welcome">Dear {invitation.guest.name}, we’d be delighted to celebrate with you.</p>
    {invitation.wedding.weddingDate && <p className="guest-invitation-date">{new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(`${invitation.wedding.weddingDate}T00:00:00+05:30`))}</p>}
    {(invitation.wedding.venueName || invitation.wedding.venueAddress) && <p className="guest-invitation-venue">{[invitation.wedding.venueName, invitation.wedding.venueAddress].filter(Boolean).join(" · ")}</p>}
    <div className="guest-invitation-rule"><span>✦</span></div>
    <h2>Your invitation</h2>
    <p className="guest-invitation-help">Please reply for each function. Your invitation includes up to {invitation.guest.partySize} {invitation.guest.partySize === 1 ? "guest" : "guests"}.</p>
    {error && <p className="guest-rsvp-error" role="alert">{error}</p>}
    {invitation.events.length === 0 ? <p className="guest-invitation-empty">The couple is still finalizing the event details. Please check back later.</p> : <div className="guest-event-list">{invitation.events.map((event) => {
      const reply = replies[event.id] ?? { status: "ATTENDING" as const, attendanceCount: 1 };
      return <article className="guest-event-card" key={event.id}>
        <p className="admin-eyebrow">WEDDING FUNCTION</p><h3>{event.name}</h3>
        <p>{eventDate(event.startAt)}</p>
        {(event.venueName || event.venueAddress) && <p>{[event.venueName, event.venueAddress].filter(Boolean).join(" · ")}</p>}
        {event.description && <p>{event.description}</p>}
        <fieldset><legend>Will you join us?</legend>
          <label><input type="radio" name={`rsvp-${event.id}`} checked={reply.status === "ATTENDING"} onChange={() => setReplies((current) => ({ ...current, [event.id]: { ...reply, status: "ATTENDING", attendanceCount: Math.max(1, reply.attendanceCount) } }))}/> Joyfully accept</label>
          <label><input type="radio" name={`rsvp-${event.id}`} checked={reply.status === "DECLINED"} onChange={() => setReplies((current) => ({ ...current, [event.id]: { ...reply, status: "DECLINED", attendanceCount: 0 } }))}/> Regretfully decline</label>
        </fieldset>
        {reply.status === "ATTENDING" && <label className="guest-party-size">People attending (including you)<select value={reply.attendanceCount} onChange={(change) => setReplies((current) => ({ ...current, [event.id]: { ...reply, attendanceCount: Number(change.target.value) } }))}>{Array.from({ length: invitation.guest.partySize }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}</select></label>}
        <div className="guest-rsvp-actions"><button className="wedding-button primary-button" type="button" disabled={busyId !== null || !sessionReady} onClick={() => void saveReply(event.id)}>{busyId === event.id ? "Saving…" : !sessionReady ? "Opening invitation…" : "Save reply"}</button>{saved[event.id] && <span role="status">Your reply is saved</span>}</div>
      </article>;
    })}</div>}
  </section>;
}
