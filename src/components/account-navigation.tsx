import Link from "next/link";
import { getAuthenticatedUser, listManagementMemberships } from "@/lib/auth/session";
import AccountNavigationActions from "./account-navigation-actions";

export default async function AccountNavigation() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return <Link className="management-link" href="/login">Management Login</Link>;

    const memberships = await listManagementMemberships(user.id);
    const coupleWedding = memberships.find((membership) => membership.role === "ADMIN");
    const primaryMembership = coupleWedding ?? (memberships.length === 1 ? memberships[0] : undefined);
    const role = memberships.length === 0
      ? "Wedding setup needed"
      : primaryMembership
        ? primaryMembership.role === "ADMIN" ? "Admin" : "Manager"
        : `${memberships.length} weddings`;
    return (
      <AccountNavigationActions
        displayName={user.displayName}
        role={role}
        workspaceHref={memberships.length === 0 ? "/onboarding" : primaryMembership ? primaryMembership.role === "ADMIN" ? `/workspace/${primaryMembership.weddingSlug}/dashboard` : `/workspace/${primaryMembership.weddingSlug}` : "/workspaces"}
        workspaceLabel={memberships.length === 0 ? "Create wedding" : primaryMembership ? "Wedding workspace" : "Weddings"}
      />
    );
  } catch {
    // Keep the public wedding page available if the account database is temporarily unreachable.
    return <Link className="management-link" href="/login">Management Login</Link>;
  }
}
