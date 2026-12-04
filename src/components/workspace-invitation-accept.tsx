"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function WorkspaceInvitationAccept({ token, email, signedIn }: { token: string; email: string; signedIn: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function accept() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/workspace-invitation/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "We couldn’t accept the invitation."); return; }
      router.push(result.href); router.refresh();
    } catch { setMessage("We couldn’t reach the server. Please try again."); }
    finally { setBusy(false); }
  }
  const returnTo = `/workspace-invitation/${encodeURIComponent(token)}`;
  return <main className="auth-page"><section className="auth-card"><p className="auth-eyebrow">MAKE MY MARRIAGE · PRIVATE INVITATION</p><h1>Join the wedding workspace</h1><p className="auth-intro">This invitation is for <strong>{email}</strong>. {signedIn ? "You must be signed in with that email." : "Sign in or create an account with that email to accept access."}</p>{signedIn && <button className="auth-submit" type="button" onClick={accept} disabled={busy}>{busy ? "Accepting…" : "Accept invitation"}</button>}{message && <p className="auth-error" role="alert">{message}</p>}<p className="auth-switch"><Link href={`/login?returnTo=${encodeURIComponent(returnTo)}`}>Sign in</Link> · <Link href={`/signup?returnTo=${encodeURIComponent(returnTo)}`}>Create account</Link></p><p className="auth-security-note">Private invitation links expire after seven days and can only be used by the invited email.</p></section></main>;
}
