export type WorkspaceAccessRole = "ADMIN" | "MANAGER";

export type WorkspaceAccessData = {
  invitations: Array<{ email: string; role: WorkspaceAccessRole; expiresAt: string }>;
  managers: Array<{ id: string; email: string; displayName: string }>;
};
