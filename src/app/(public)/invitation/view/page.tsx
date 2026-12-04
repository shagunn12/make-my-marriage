import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import BrandLockup from "@/components/brand-lockup";
import GuestInvitation from "@/components/guest-invitation";
import { resolveGuestInvitation } from "@/lib/guests/repository";

export const runtime = "nodejs";

export default async function GuestInvitationViewPage() {
  const token = (await cookies()).get("mmm_guest")?.value;
  if (!token) notFound();
  const invitation = await resolveGuestInvitation(token);
  if (!invitation) notFound();
  return <main className="guest-invitation-page">
    <header className="guest-invitation-header"><BrandLockup /></header>
    <GuestInvitation invitation={invitation} />
    <footer className="guest-invitation-footer">A personal invitation · Make My Marriage</footer>
  </main>;
}
