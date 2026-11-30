"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type AccountNavigationActionsProps = {
  displayName: string;
  role: string;
  workspaceHref?: string;
  workspaceLabel: string;
};

export default function AccountNavigationActions({ displayName, role, workspaceHref, workspaceLabel }: AccountNavigationActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign-out failed");
      router.refresh();
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className="account-navigation">
      <span className="account-identity">
        <strong>{displayName}</strong>
        <span className="account-role">{role}</span>
      </span>
      {workspaceHref && <Link className="account-workspace-link" href={workspaceHref}>{workspaceLabel}</Link>}
      <button className="account-signout" type="button" onClick={signOut} disabled={busy}>
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}
