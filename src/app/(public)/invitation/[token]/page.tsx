import { notFound } from "next/navigation";
import BrandLockup from "@/components/brand-lockup";
import GuestInvitation from "@/components/guest-invitation";
import { resolveGuestInvitation } from "@/lib/guests/repository";

export const runtime = "nodejs";

export default async function GuestInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (token.length < 32 || token.length > 128) notFound();
  const invitation = await resolveGuestInvitation(token);
  if (!invitation) notFound();

  return <main className="guest-invitation-page">
    <header className="guest-invitation-header"><BrandLockup /></header>
    <GuestInvitation token={token} invitation={invitation} />
    <footer className="guest-invitation-footer">A personal invitation · Make My Marriage</footer>
  </main>;
}
