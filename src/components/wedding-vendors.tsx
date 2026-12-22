"use client";

import { useState, type FormEvent } from "react";
import { VENDOR_CATEGORIES, type VendorCategory, type WeddingVendorResult } from "@/lib/vendors/types";

export default function WeddingVendors({ slug, venueName, venueAddress, configured }: { slug: string; venueName: string; venueAddress: string; configured: boolean }) {
  const [category, setCategory] = useState<VendorCategory>("PHOTOGRAPHER");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchArea, setSearchArea] = useState([venueName, venueAddress].filter(Boolean).join(", "));
  const [results, setResults] = useState<WeddingVendorResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [searchAreaError, setSearchAreaError] = useState("");
  const [searchTermError, setSearchTermError] = useState("");
  const api = `/api/workspace/${encodeURIComponent(slug)}/vendors`;

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedArea = searchArea.trim();
    const trimmedTerm = searchTerm.trim();
    const areaError = trimmedArea.length < 2 ? "Enter a city, neighbourhood, or venue address to search." : "";
    const termError = category === "OTHER" && trimmedTerm.length < 2 ? "Enter at least 2 characters for the service you’re looking for." : "";
    setSearchAreaError(areaError);
    setSearchTermError(termError);
    if (areaError || termError) {
      setResults(null);
      setMessage("");
      return;
    }

    setBusy(true);
    setMessage("");
    setResults(null);
    try {
      const response = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, searchTerm: trimmedTerm, searchArea: trimmedArea }),
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) {
        setMessage(payload.error ?? "Vendor search is temporarily unavailable.");
        return;
      }
      setResults(payload.results);
      if (payload.results.length === 0) setMessage("No matching businesses came back for that search. Try another category or service.");
    } catch {
      setMessage("We couldn’t reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="vendor-page-layout">
    <section className="admin-panel vendor-search-panel">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">VENDOR DISCOVERY</p><h2>Find your wedding team</h2></div></div>
      <p className="vendor-search-description">Search local photographers, caterers, decorators, and more. The search area starts with your wedding venue, and you can change it for each search. Confirm details and availability directly with each business.</p>
      <form className={`vendor-search-form${category === "OTHER" ? " has-other" : ""}`} onSubmit={(event) => void search(event)} noValidate>
          <label htmlFor="vendor-category">Service<select id="vendor-category" value={category} onChange={(event) => { setCategory(event.target.value as VendorCategory); setResults(null); setMessage(""); setSearchTermError(""); }}>
            {VENDOR_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select></label>
          {category === "OTHER" && <label htmlFor="vendor-search-term">What are you looking for?<input id="vendor-search-term" required minLength={2} maxLength={100} value={searchTerm} onChange={(event) => { setSearchTerm(event.target.value); if (event.target.value.trim().length >= 2) setSearchTermError(""); }} aria-invalid={Boolean(searchTermError)} aria-describedby={searchTermError ? "vendor-search-term-error" : undefined} placeholder="e.g. wedding transport"/>{searchTermError && <span className="vendor-field-error" id="vendor-search-term-error" role="alert">{searchTermError}</span>}</label>}
          <label className="vendor-search-area" htmlFor="vendor-search-area">Search area<input id="vendor-search-area" required minLength={2} maxLength={200} value={searchArea} onChange={(event) => { setSearchArea(event.target.value); if (event.target.value.trim().length >= 2) setSearchAreaError(""); }} aria-invalid={Boolean(searchAreaError)} aria-describedby={searchAreaError ? "vendor-search-area-error" : undefined} placeholder="City, neighbourhood, or venue address"/>{searchAreaError && <span className="vendor-field-error" id="vendor-search-area-error" role="alert">{searchAreaError}</span>}</label>
          <button className="admin-event-cta" type="submit" disabled={busy || !configured}>{busy ? "Searching…" : "Search vendors"}</button>
      </form>
      {configured ? <p className="vendor-location-note">Search results come from Google Maps and aren’t saved to your wedding workspace.</p> : <p className="vendor-setup-note">To enable search, save a Google Maps Demo Key as <code>GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code>. Keep the key private. Google’s demo key allows up to 100 requests per day to Places API.</p>}
    </section>

    <section className="admin-panel vendor-results-panel">
      <div className="admin-panel-heading"><div><p className="admin-eyebrow">LOCAL WEDDING SERVICES</p><h2>Vendor suggestions</h2></div>{results && <span className="expense-count-badge">{results.length} {results.length === 1 ? "result" : "results"}</span>}</div>
      {results?.length ? <>
        <ul className="vendor-results-list">{results.map((vendor) => <li className="vendor-result-card" key={vendor.id}>
          <div className="vendor-result-main"><p className="vendor-result-type">{vendor.category}</p><h3>{vendor.name}</h3>{vendor.address && <p>{vendor.address}</p>}{vendor.phone && <p>{vendor.phone}</p>}</div>
          <div className="vendor-result-actions">{vendor.phone && <a href={`tel:${vendor.phone.replace(/[^+\d]/g, "")}`}>Call</a>}{vendor.websiteUrl && <a href={vendor.websiteUrl} target="_blank" rel="noreferrer">Website</a>}<a href={vendor.mapsUrl} target="_blank" rel="noreferrer">Google Maps</a></div>
        </li>)}</ul>
        <p className="vendor-google-attribution">Business names and details provided by <a href="https://maps.google.com" target="_blank" rel="noreferrer">Google Maps</a>.</p>
      </> : message ? <div className="vendor-empty-state"><strong>{message.includes("No matching") ? "No matches found" : message.toLowerCase().includes("limit") ? "Search limit reached" : "Search unavailable"}</strong><p>{message}</p></div> : <div className="vendor-empty-state"><strong>Start with a service</strong><p>Choose a category and search area to find businesses near the wedding. No search results are saved in the workspace.</p></div>}
    </section>
  </div>;
}
