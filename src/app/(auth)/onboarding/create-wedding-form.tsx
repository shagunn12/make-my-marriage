"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export default function CreateWeddingForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(["brideName", "groomName", "weddingDate", "venueName", "venueAddress"].map((key) => [key, String(form.get(key) ?? "")]));

    try {
      const response = await fetch("/api/weddings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: { error?: string; slug?: string } = await response.json();
      if (!response.ok || !result.slug) {
        setError(result.error ?? "We couldn’t create the wedding workspace. Please try again.");
        return;
      }
      router.push(`/workspace/${result.slug}/dashboard`);
      router.refresh();
    } catch {
      setError("We couldn’t reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form wedding-setup-form" onSubmit={submit}>
      <div className="setup-name-grid">
        <label htmlFor="brideName">Bride’s name
          <input id="brideName" name="brideName" autoComplete="off" minLength={2} maxLength={100} required />
        </label>
        <label htmlFor="groomName">Groom’s name
          <input id="groomName" name="groomName" autoComplete="off" minLength={2} maxLength={100} required />
        </label>
      </div>
      <label htmlFor="weddingDate">Wedding date
        <input id="weddingDate" name="weddingDate" type="date" required />
      </label>
      <label htmlFor="venueName">Venue name
        <input id="venueName" name="venueName" maxLength={140} required />
      </label>
      <label htmlFor="venueAddress">Venue address
        <input id="venueAddress" name="venueAddress" maxLength={300} required />
      </label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Creating your workspace…" : "Create wedding workspace"}</button>
      <p className="auth-help">This account can create one wedding website. You’ll become its first Admin and can invite your partner and helpers after setup.</p>
    </form>
  );
}
