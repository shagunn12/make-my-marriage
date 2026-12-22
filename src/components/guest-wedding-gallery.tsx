"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import type { PublicGallery, GalleryPhoto } from "@/lib/gallery/types";

export default function GuestWeddingGallery({ token, gallery }: { token: string; gallery: Omit<PublicGallery, "albums" | "storageReady"> }) {
  const fixedEvent = gallery.scopeType === "EVENT";
  const [eventId, setEventId] = useState(gallery.selectedEventId ?? gallery.events[0]?.id ?? "");
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [storageReady, setStorageReady] = useState(true);
  const [loading, setLoading] = useState(Boolean(gallery.selectedEventId ?? gallery.events[0]?.id));
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const api = `/api/gallery/${encodeURIComponent(token)}`;

  const loadPhotos = useCallback(async (offset = 0, append = false) => {
    if (!eventId) { setPhotos([]); setLoading(false); return; }
    setLoading(true);
    if (!append) setPhotos([]);
    setMessage("");
    try {
      const response = await fetch(`${api}?eventId=${encodeURIComponent(eventId)}&offset=${offset}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "The gallery could not be opened."); return; }
      setStorageReady(result.storageReady);
      setPhotos((current) => append ? [...current, ...result.photos] : result.photos);
      setHasMore(result.hasMore);
      setNextOffset(result.nextOffset);
    } catch { setMessage("We couldn’t reach the gallery. Please try again."); }
    finally { setLoading(false); }
  }, [api, eventId]);

  useEffect(() => {
    if (!eventId) return;
    let active = true;
    fetch(`${api}?eventId=${encodeURIComponent(eventId)}&offset=0`, { cache: "no-store" })
      .then(async (response) => ({ response, result: await response.json() }))
      .then(({ response, result }) => {
        if (!active) return;
        if (!response.ok) { setMessage(result.error ?? "The gallery could not be opened."); return; }
        setStorageReady(result.storageReady);
        setPhotos(result.photos);
        setHasMore(result.hasMore);
        setNextOffset(result.nextOffset);
      })
      .catch(() => { if (active) setMessage("We couldn’t reach the gallery. Please try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, eventId]);

  async function upload(file: File) {
    if (!eventId) { setMessage("Choose the wedding event for this photo first."); return; }
    if (!file.type || file.size < 1 || file.size > 15 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Choose a JPEG, PNG, or WebP photo up to 15 MB.");
      return;
    }
    setUploading(true);
    setMessage("");
    try {
      const intentResponse = await fetch(`${api}/upload-intents`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, contentType: file.type, sizeBytes: file.size }) });
      const intent = await intentResponse.json();
      if (!intentResponse.ok) { setMessage(intent.error ?? "The photo upload could not start."); return; }
      const uploadResponse = await fetch(intent.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!uploadResponse.ok) { setMessage("The photo could not be uploaded. Please try again."); return; }
      const completeResponse = await fetch(`${api}/uploads/${intent.uploadId}/complete`, { method: "POST" });
      const complete = await completeResponse.json();
      if (!completeResponse.ok) { setMessage(complete.error ?? "The uploaded photo could not be added to the gallery."); return; }
      await loadPhotos();
      setMessage("Photo added to the gallery.");
    } catch { setMessage("The upload was interrupted. Please try again."); }
    finally { setUploading(false); }
  }

  return <section className="public-gallery-content">
    <div className="public-gallery-controls"><label htmlFor="gallery-event">{fixedEvent ? "This album" : "Choose an event album"}<select id="gallery-event" value={eventId} disabled={fixedEvent || gallery.events.length === 0 || uploading} onChange={(event) => { setPhotos([]); setLoading(true); setEventId(event.target.value); }}>{gallery.events.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className={`gallery-upload-button${uploading || !storageReady || !eventId ? " is-disabled" : ""}`}>{uploading ? "Adding photo…" : "Add a photo"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || !storageReady || !eventId} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.currentTarget.value = ""; }}/></label></div>
    {!storageReady && <p className="gallery-storage-note-public">Photo sharing is being prepared. Please check back soon.</p>}
    {message && <p role="status" className="gallery-public-message">{message}</p>}
    {loading && photos.length === 0 ? <div className="gallery-public-empty"><span className="gallery-loading-mark" aria-hidden="true">✦</span><p>Opening your wedding album…</p></div> : photos.length === 0 ? <div className="gallery-public-empty"><span aria-hidden="true">✦</span><h2>Make this album yours, too.</h2><p>Share a favorite moment from the celebration. Photos appear here as soon as the upload is verified.</p></div> : <div className="gallery-public-photo-grid">{photos.map((photo) => <a href={photo.imageUrl} target="_blank" rel="noreferrer" key={photo.id} aria-label={`View photo from ${photo.eventName}`}><Image src={photo.imageUrl} alt={`Wedding celebration photo from ${photo.eventName}`} width={640} height={640} unoptimized loading="lazy"/></a>)}</div>}
    {hasMore && <button type="button" className="gallery-more-button" disabled={loading} onClick={() => void loadPhotos(nextOffset, true)}>{loading ? "Loading…" : "See more photos"}</button>}
  </section>;
}
