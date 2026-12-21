"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type WeddingSettings = { brideName: string; groomName: string; weddingDate: string; venueName: string; venueAddress: string };

export default function WeddingSettingsForm({ slug, initialSettings }: { slug: string; initialSettings: WeddingSettings }) {
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  function update<K extends keyof WeddingSettings>(key: K, value: WeddingSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/workspace/${encodeURIComponent(slug)}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "Wedding settings could not be saved."); return; }
      setMessage("Wedding details saved.");
      router.refresh();
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(false); }
  }

  return <section className="admin-panel wedding-settings-panel">
    <div className="admin-panel-heading"><div><p className="admin-eyebrow">YOUR WEDDING DETAILS</p><h2>Couple, date &amp; venue</h2></div><span className="access-admin-badge">Admin controls</span></div>
    <p className="expense-help">These details appear in your planning workspace and guest-facing wedding information. The workspace link stays the same when you edit them.</p>
    <form className="wedding-settings-form" onSubmit={(event) => void save(event)}>
      <label>Bride’s name<input required minLength={2} maxLength={100} value={settings.brideName} onChange={(event) => update("brideName", event.target.value)}/></label>
      <label>Groom’s name<input required minLength={2} maxLength={100} value={settings.groomName} onChange={(event) => update("groomName", event.target.value)}/></label>
      <label>Wedding date<input required type="date" value={settings.weddingDate} onChange={(event) => update("weddingDate", event.target.value)}/></label>
      <label>Venue name<input required minLength={2} maxLength={140} value={settings.venueName} onChange={(event) => update("venueName", event.target.value)}/></label>
      <label className="wedding-address-field">Venue address<input required minLength={4} maxLength={300} value={settings.venueAddress} onChange={(event) => update("venueAddress", event.target.value)}/></label>
      <div className="expense-submit-row"><button className="admin-event-cta" type="submit" disabled={busy}>{busy ? "Saving…" : "Save wedding details"}</button>{message && <p role="status" className="expense-message">{message}</p>}</div>
    </form>
  </section>;
}
