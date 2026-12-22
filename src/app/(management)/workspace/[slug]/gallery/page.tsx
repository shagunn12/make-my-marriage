import { notFound, redirect } from "next/navigation";
import { WorkspacePageShell } from "@/components/admin-dashboard";
import WeddingGalleryManager from "@/components/wedding-gallery-manager";
import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { listPublishedWeddingEvents } from "@/lib/events/repository";
import { listActiveGalleryLinks, listGalleryPhotos } from "@/lib/gallery/repository";
import { createGalleryReadUrl, isGalleryStorageConfigured } from "@/lib/gallery/storage";

export const runtime = "nodejs";

export default async function WeddingGalleryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/workspace/${slug}/gallery`)}`);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) notFound();
  const [events, links, page] = await Promise.all([
    listPublishedWeddingEvents(membership.weddingId),
    listActiveGalleryLinks(membership.weddingId),
    listGalleryPhotos(membership.weddingId, null, 0, 36),
  ]);
  const storageReady = isGalleryStorageConfigured();
  const photos = storageReady ? await Promise.all(page.photos.map(async ({ objectKey, ...photo }) => ({ ...photo, imageUrl: await createGalleryReadUrl(objectKey) }))) : [];
  return <WorkspacePageShell weddingSlug={slug} brideName={membership.brideName} groomName={membership.groomName} userName={user.displayName} role={membership.role} activeItem="Gallery">
    <div className="tasks-route-intro"><p className="admin-eyebrow">SAVE EVERY MOMENT</p><h1>Your wedding, through every lens.</h1><p>Share one gallery link, or a separate QR code for each published event. Guests can add photos without an account.</p></div>
    <WeddingGalleryManager slug={slug} events={events} initialLinks={links} initialPhotos={photos} initialHasMore={page.hasMore} initialNextOffset={page.nextOffset} storageReady={storageReady}/>
  </WorkspacePageShell>;
}
