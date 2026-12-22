"use client";

import { useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import type { WeddingEvent } from "@/lib/events/repository";
import type { GalleryLinkSummary, GalleryPhoto } from "@/lib/gallery/types";

type ShareLink = { scopeType: "MAIN" | "EVENT"; eventId: string | null; title: string; url: string; qr: string };

export default function WeddingGalleryManager({ slug, events, initialLinks, initialPhotos, initialHasMore, initialNextOffset, storageReady }: { slug: string; events: WeddingEvent[]; initialLinks: GalleryLinkSummary[]; initialPhotos: GalleryPhoto[]; initialHasMore: boolean; initialNextOffset: number; storageReady: boolean }) {
  const [links, setLinks] = useState(initialLinks);
  const [photos, setPhotos] = useState(initialPhotos);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [nextOffset, setNextOffset] = useState(initialNextOffset);
  const [shareLink, setShareLink] = useState<ShareLink | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const api = `/api/workspace/${encodeURIComponent(slug)}`;

  async function createLink(scopeType: "MAIN" | "EVENT", eventId: string | null, title: string) {
    if (!storageReady) { setMessage("Set up Tigris photo storage before creating a share link."); return; }
    const key = `${scopeType}:${eventId ?? "main"}`;
    if (links.some((link) => link.scopeType === scopeType && link.eventId === eventId) && !window.confirm("Replace this gallery link? The previous link will stop working.")) return;
    setBusy(key);
    setMessage("");
    try {
      const response = await fetch(`${api}/gallery-links`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scopeType, eventId }) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "The gallery link could not be created."); return; }
      const url = `${window.location.origin}/gallery/${result.token}`;
      const qr = await QRCode.toDataURL(url, { width: 300, margin: 2, color: { dark: "#580014", light: "#fffefd" } });
      const summary: GalleryLinkSummary = { ...result.link, eventName: title === "Main gallery" ? null : title };
      setLinks((current) => [...current.filter((item) => item.scopeType !== scopeType || item.eventId !== eventId), summary]);
      setShareLink({ scopeType, eventId, title, url, qr });
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(""); }
  }

  async function revokeLink(link: GalleryLinkSummary) {
    if (!window.confirm("Revoke this gallery link? Anyone using it will lose access.")) return;
    setBusy(`revoke:${link.id}`);
    try {
      const response = await fetch(`${api}/gallery-links/${link.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "The link could not be revoked."); return; }
      setLinks((current) => current.filter((item) => item.id !== link.id));
      if (shareLink?.eventId === link.eventId && shareLink.scopeType === link.scopeType) setShareLink(null);
      setMessage("Gallery link revoked.");
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(""); }
  }

  async function copyLink() {
    if (!shareLink) return;
    try { await navigator.clipboard.writeText(shareLink.url); setMessage("Gallery link copied."); }
    catch { setMessage("Copy wasn’t available. Select the link below to copy it."); }
  }

  async function loadMore() {
    setBusy("photos");
    setMessage("");
    try {
      const response = await fetch(`${api}/gallery?offset=${nextOffset}&limit=36`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "Older photos could not be loaded."); return; }
      setPhotos((current) => [...current, ...result.photos]);
      setHasMore(result.hasMore);
      setNextOffset(result.nextOffset);
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(""); }
  }

  async function removePhoto(photo: GalleryPhoto) {
    if (!window.confirm("Remove this photo from the wedding gallery?")) return;
    setBusy(`photo:${photo.id}`);
    setMessage("");
    try {
      const response = await fetch(`${api}/photos/${photo.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "The photo could not be removed."); return; }
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
      setNextOffset((current) => Math.max(0, current - 1));
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(""); }
  }

  function linkFor(scopeType: "MAIN" | "EVENT", eventId: string | null) { return links.find((link) => link.scopeType === scopeType && link.eventId === eventId); }
  function albumCard(title: string, eventId: string | null, event?: WeddingEvent) {
    const scopeType = eventId ? "EVENT" : "MAIN";
    const current = linkFor(scopeType, eventId);
    const key = `${scopeType}:${eventId ?? "main"}`;
    const needsPublishedEvent = !eventId && events.length === 0;
    return <article className="gallery-album-card" key={key}>
      <div className="gallery-album-art"><Image src={event ? "/wedding-celebration-detail.jpg" : "/wedding-celebration-main.jpg"} alt="" fill sizes="120px"/><span aria-hidden="true">✦</span><small>{event ? "EVENT GALLERY" : "ALL EVENTS"}</small></div>
      <div className="gallery-album-copy"><p className="admin-eyebrow">{event ? "PUBLISHED FUNCTION" : "SHARED WEDDING GALLERY"}</p><h3>{title}</h3>{event?.startAt && <p>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(event.startAt))}{event.venueName ? ` · ${event.venueName}` : ""}</p>}<div className="gallery-album-actions"><button className="admin-event-cta" type="button" disabled={!storageReady || Boolean(busy) || needsPublishedEvent} onClick={() => void createLink(scopeType, eventId, title)}>{needsPublishedEvent ? "Publish an event first" : busy === key ? "Creating…" : current ? "Replace link & QR" : "Create link & QR"}</button>{current && <button className="gallery-text-button" type="button" disabled={Boolean(busy)} onClick={() => void revokeLink(current)}>{busy === `revoke:${current.id}` ? "Revoking…" : "Revoke"}</button>}</div>{current && <p className="gallery-link-state">An active guest link exists. Create a replacement to see and download its QR code again.</p>}</div>
    </article>;
  }

  return <div className="gallery-manager-layout">
    {!storageReady && <aside className="gallery-storage-note"><strong>Photo storage needs setup</strong><p>This gallery uses private Tigris storage with temporary upload and viewing links. Add the Tigris bucket and API credentials to the server environment to enable guest uploads.</p></aside>}
    <section className="admin-panel gallery-albums-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">GUEST PHOTO SHARING</p><h2>Albums &amp; QR codes</h2></div><span className="expense-count-badge">{events.length} published {events.length === 1 ? "event" : "events"}</span></div><div className="gallery-album-grid">{albumCard("Main gallery", null)}{events.map((event) => albumCard(event.name, event.id, event))}</div>{events.length === 0 && <p className="gallery-no-events">Publish an event to create its QR code. The main gallery link will let guests choose from published events.</p>}</section>

    {shareLink && <section className="admin-panel gallery-share-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">READY TO SHARE</p><h2>{shareLink.title}</h2></div><button className="expense-cancel-button" type="button" onClick={() => setShareLink(null)}>Close</button></div><div className="gallery-share-content"><Image src={shareLink.qr} alt={`QR code for ${shareLink.title}`} width={170} height={170} unoptimized/><div><p>Anyone with this link can view and upload photos to this album. Share it only with people you want to have access.</p><label htmlFor="gallery-share-url">Guest gallery link</label><input id="gallery-share-url" readOnly value={shareLink.url} onFocus={(event) => event.currentTarget.select()}/><div className="gallery-share-actions"><button className="admin-event-cta" type="button" onClick={() => void copyLink()}>Copy link</button><a className="gallery-download-qr" href={shareLink.qr} download="wedding-gallery-qr.png">Download QR code</a></div></div></div></section>}

    <section className="admin-panel gallery-photos-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">GUEST MEMORIES</p><h2>Recent photos</h2></div>{photos.length > 0 && <span className="expense-count-badge">{photos.length}{hasMore ? "+" : ""} photos</span>}</div>
      {!storageReady ? <div className="wedding-tasks-empty"><span>✦</span><strong>Your gallery will appear here</strong><p>Connect Tigris to safely receive and show guest photos.</p></div> : photos.length === 0 ? <div className="wedding-tasks-empty"><span>✦</span><strong>Your gallery starts here</strong><p>Share a gallery link or event QR code and guest photos will appear here.</p></div> : <div className="gallery-photo-grid">{photos.map((photo) => <article className="gallery-photo-card" key={photo.id}><a href={photo.imageUrl} target="_blank" rel="noreferrer"><Image src={photo.imageUrl} alt={`Guest photo from ${photo.eventName}`} width={480} height={480} unoptimized loading="lazy"/></a><div><span>{photo.eventName}</span><button type="button" disabled={Boolean(busy)} aria-label={`Remove photo from ${photo.eventName}`} onClick={() => void removePhoto(photo)}>{busy === `photo:${photo.id}` ? "Removing…" : "Remove"}</button></div></article>)}</div>}
      {hasMore && <div className="expense-load-more"><span>Showing {photos.length} recent photos</span><button className="admin-event-cta" type="button" disabled={busy === "photos"} onClick={() => void loadMore()}>{busy === "photos" ? "Loading…" : "Load older photos"}</button></div>}
    </section>
    {message && <p role="status" className="expense-message gallery-message">{message}</p>}
  </div>;
}
