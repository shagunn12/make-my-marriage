import { notFound } from "next/navigation";
import BrandLockup from "@/components/brand-lockup";
import GuestWeddingGallery from "@/components/guest-wedding-gallery";
import { resolvePublicGalleryLink } from "@/lib/gallery/repository";

export const runtime = "nodejs";

export default async function PublicWeddingGalleryPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) notFound();
  const link = await resolvePublicGalleryLink(token);
  if (!link) notFound();
  const gallery = { weddingName: link.weddingName, brideName: link.brideName, groomName: link.groomName, scopeType: link.scopeType, selectedEventId: link.selectedEventId, events: link.events };
  return <main className="public-gallery-page">
    <header className="public-gallery-header"><BrandLockup/></header>
    <section className="public-gallery-hero"><p className="admin-eyebrow">A SHARED ALBUM FOR</p><h1>{link.brideName} <span>&amp;</span> {link.groomName}</h1><p>{link.weddingName} · Every lovely moment, collected together.</p></section>
    <GuestWeddingGallery token={token} gallery={gallery}/>
    <footer className="guest-invitation-footer">A wedding gallery · Make My Marriage</footer>
  </main>;
}
