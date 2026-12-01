import { MongoClient, MongoServerError } from "mongodb";

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB_NAME;

if (!uri || !databaseName) {
  console.error("Set MONGODB_URI and MONGODB_DB_NAME in .env.local before running db:setup.");
  process.exitCode = 1;
} else {
  const client = new MongoClient(uri, {
    appName: "make-my-marriage-db-setup",
    maxPoolSize: 2,
  });

  const indexDefinitions = {
    weddings: [
      { key: { slug: 1 }, name: "uq_weddings_slug", unique: true },
    ],
    users: [
      { key: { normalizedEmail: 1 }, name: "uq_users_normalized_email", unique: true },
    ],
    memberships: [
      { key: { weddingId: 1, userId: 1 }, name: "uq_memberships_wedding_user", unique: true },
      {
        key: { userId: 1 },
        name: "uq_memberships_one_active_admin_wedding_per_user",
        unique: true,
        partialFilterExpression: { role: "ADMIN", status: "ACTIVE" },
      },
      { key: { weddingId: 1, role: 1, status: 1 }, name: "ix_memberships_wedding_role_status" },
    ],
    membershipInvitations: [
      { key: { tokenHash: 1 }, name: "uq_membership_invitations_token_hash", unique: true },
      { key: { expiresAt: 1 }, name: "ttl_membership_invitations_expires_at", expireAfterSeconds: 0 },
    ],
    sessions: [
      { key: { sessionTokenHash: 1 }, name: "uq_sessions_token_hash", unique: true },
      { key: { expiresAt: 1 }, name: "ttl_sessions_expires_at", expireAfterSeconds: 0 },
    ],
    authTokens: [
      { key: { tokenHash: 1 }, name: "uq_auth_tokens_hash", unique: true },
      { key: { expiresAt: 1 }, name: "ttl_auth_tokens_expires_at", expireAfterSeconds: 0 },
    ],
    events: [
      { key: { weddingId: 1, slug: 1 }, name: "uq_events_wedding_slug", unique: true },
      { key: { weddingId: 1, status: 1, startAt: 1 }, name: "ix_events_wedding_status_start" },
    ],
    guests: [
      { key: { weddingId: 1, status: 1, displayNameNormalized: 1 }, name: "ix_guests_wedding_status_name" },
    ],
    eventInvitations: [
      { key: { weddingId: 1, guestId: 1, eventId: 1 }, name: "uq_invitations_wedding_guest_event", unique: true },
      { key: { weddingId: 1, eventId: 1, state: 1, rsvpStatus: 1 }, name: "ix_invitations_event_state_rsvp" },
    ],
    guestAccessTokens: [
      { key: { tokenHash: 1 }, name: "uq_guest_tokens_hash", unique: true },
      { key: { guestId: 1, revokedAt: 1 }, name: "ix_guest_tokens_guest_revoked" },
    ],
    galleryLinks: [
      { key: { tokenHash: 1 }, name: "uq_gallery_links_token_hash", unique: true },
      { key: { weddingId: 1, eventId: 1, status: 1 }, name: "ix_gallery_links_wedding_event_status" },
    ],
    photos: [
      { key: { weddingId: 1, eventId: 1, status: 1, createdAt: -1, _id: -1 }, name: "ix_photos_album_page" },
      { key: { weddingId: 1, objectKey: 1 }, name: "uq_photos_wedding_object_key", unique: true },
      { key: { status: 1, cleanupState: 1, cleanupNextAttemptAt: 1 }, name: "ix_photos_cleanup" },
    ],
    expenses: [
      { key: { weddingId: 1, status: 1, expenseDate: -1 }, name: "ix_expenses_wedding_date" },
      { key: { weddingId: 1, status: 1, category: 1, expenseDate: -1 }, name: "ix_expenses_wedding_category_date" },
    ],
    tasks: [
      { key: { weddingId: 1, status: 1, dueDate: 1, createdAt: -1 }, name: "ix_tasks_wedding_status_due_created" },
    ],
    emailJobs: [
      { key: { idempotencyKey: 1 }, name: "uq_email_jobs_idempotency_key", unique: true },
      { key: { status: 1, nextAttemptAt: 1, createdAt: 1 }, name: "ix_email_jobs_due" },
      { key: { status: 1, lockExpiresAt: 1 }, name: "ix_email_jobs_expired_lease" },
    ],
    emailProviderEvents: [
      { key: { provider: 1, providerEventId: 1 }, name: "uq_provider_events_provider_id", unique: true },
    ],
    auditEvents: [
      { key: { weddingId: 1, occurredAt: -1 }, name: "ix_audit_wedding_recent" },
      { key: { weddingId: 1, targetType: 1, targetId: 1, occurredAt: -1 }, name: "ix_audit_target_history" },
    ],
  };

  try {
    await client.connect();
    const database = client.db(databaseName);

    const weddingIndexes = await database.collection("weddings").listIndexes().toArray().catch((error) => {
      if (error instanceof MongoServerError && error.code === 26) return [];
      throw error;
    });
    for (const index of weddingIndexes) {
      if (Object.hasOwn(index.key, "singletonKey")) {
        await database.collection("weddings").dropIndex(index.name);
        console.log(`Removed obsolete single-workspace index: ${index.name}`);
      }
    }

    for (const [collectionName, indexes] of Object.entries(indexDefinitions)) {
      await database.collection(collectionName).createIndexes(indexes);
      console.log(`Indexes ready: ${collectionName}`);
    }

    console.log(`Database setup complete for ${databaseName}.`);
    console.log("Guest email uniqueness was left unset because its sharing policy is still open.");
  } catch (error) {
    console.error("Database setup failed. Check the Atlas URI, database user permissions, and IP access list.");
    console.error(error instanceof Error ? error.message : "Unknown MongoDB error");
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}
