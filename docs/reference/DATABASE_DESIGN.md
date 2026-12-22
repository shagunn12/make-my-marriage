# Make My Marriage — Database Design

MongoDB collections, relationships, indexes and data integrity rules

| **Document detail** | **Value**                                                        |
|---------------------|------------------------------------------------------------------|
| Version             | 1.0 — V1 design proposal                                         |
| Date                | 19 October 2026                                                  |
| Product scope       | Many couples on the platform; one Admin wedding per account; up to 5,000 primary invitees per wedding |
| Application stack   | Next.js + Node.js on Vercel; MongoDB cluster; Tigris      |
| Status              | Draft for implementation review; open assumptions are called out |

*Purpose: define a practical and secure document model before implementation. The design favors separate, indexed collections for records that are queried, updated or grown independently.*

## Executive Summary
Make My Marriage is a multi-wedding planning and management application. Each couple creates a private workspace. MongoDB stores authoritative business records; Tigris stores photo bytes. The database design must support workspace-scoped Admin and Manager permissions, event-level guest invitations and RSVPs, an overall party-size cap, photo metadata, expense totals, and reliable invitation/reminder jobs.

The platform supports many couples, but an account can have only one active ADMIN wedding membership. A user may separately hold MANAGER memberships in weddings they help with. The database enforces the Admin limit with a partial unique index.

The principal modeling choice is to keep one document per primary guest and one eventInvitations document per guest/event pair. This avoids embedding a growing list of events and response history inside a guest record and makes event attendance queries straightforward.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Design rule</strong></p>
<p>Do not store photo binaries in MongoDB. Do not treat a guest invitation token or gallery link as an account. Tokens grant only narrowly scoped capabilities and are stored as hashes, never as raw token strings.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### What this document covers
- Collection definitions and the relationships between them.
- Field types, enumerated states and validation rules.
- Unique and compound indexes for the expected query patterns.
- RSVP and companion-count consistency, duplicate guest handling, and expense arithmetic.
- Photo-upload metadata and Tigris workflow.
- Email job persistence, delivery webhooks, audit records and retention.

## 1. Scope and Confirmed Product Rules
| **Area**                | **Database design consequence**                                                                                                      |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| Multiple weddings       | Each couple has a wedding document. Every wedding-owned record and query is scoped by weddingId and an active membership.               |
| Roles                   | users hold login identities; memberships grant ADMIN or MANAGER access to the wedding.                                               |
| Admin / Manager         | Only ADMIN can add or remove MANAGER memberships. Managers cannot change roles.                                                      |
| Guest access            | Guests have no account. They use revocable, high-entropy invitation links for RSVP and separate gallery links for upload/view.       |
| Event-level invitations | One eventInvitations record per guest/event assignment; unique index prevents duplicate pairs.                                       |
| Guest email             | Email is required for invitations and reminders. Normalize email for duplicate detection.                                            |
| Additional attendees    | Fixed wedding-wide maximum of four companions; partySize is 1–5 including the primary guest.                                         |
| Gallery                 | Function-level QR links; immediate visibility after upload verification; guests cannot delete any photos.                            |
| Expenses                | Store total payable and amount paid in integer paise; calculate pending amount rather than making it an independent source of truth. |
| Retention               | Admin-controlled archive/deletion lifecycle with explicit Tigris cleanup and token revocation.                                           |

## 2. Database Design Principles
- Use references for independently queried entities and for many-to-many relationships. Do not embed all events, guests, photos or invitations inside one wedding document.
- Every wedding-owned collection includes weddingId. Resolve workspace access from a server-validated membership and scope every query and mutation to that weddingId.
- Use ObjectId for internal primary keys and references. Use cryptographically random bearer tokens for public links; only their SHA-256 hashes are stored.
- Store timestamps as BSON Date values. Store event instants in UTC and render them using the wedding timezone, defaulting to Asia/Kolkata.
- Store money in integer paise to avoid floating-point arithmetic. Currency is INR in V1.
- Use unique indexes to enforce deduplication and relationship uniqueness. Enforce cross-document rules in service logic and transactions.
- Prefer calculated totals over duplicated counters for V1. If measured performance later requires denormalized counters, update them atomically and add reconciliation jobs.
- Use soft deletion / archival for important records. Physical deletion of photos also needs an Tigris object-deletion operation.

## 3. Logical Collection Relationship Map
The diagram below shows the main references. Dashed or optional relationships represent audit/creator associations rather than strict parent-child ownership.

<img src="assets/database/media/image1.png" style="width:6.8in;height:5.3671in" />

*Figure 1. Logical relationships between MongoDB collections. Tigris stores the photo files referenced by photos.objectKey.*

## 4. Collection Overview
| **Collection**      | **Purpose**                                                 | **Growth / ownership**                         |
|---------------------|-------------------------------------------------------------|------------------------------------------------|
| weddings            | Couple details and wedding-wide settings.                   | One document per couple/workspace.             |
| users               | Management identities and password hashes.                  | One per management account.                    |
| memberships         | Maps users to wedding roles and access status.              | One per user/wedding.                          |
| membershipInvitations | Workspace-scoped invitation to join as ADMIN or MANAGER.  | Single-use token hash; expires and can be revoked. |
| sessions            | Revocable authenticated sessions.                           | One per signed-in device/session; TTL cleanup. |
| authTokens          | Short-lived password-reset / verification tokens.           | Temporary; TTL cleanup.                        |
| events              | Wedding functions and venue details.                        | One per function.                              |
| guests              | Primary invitee/contact record and wedding-wide party size. | One per invited primary contact.               |
| eventInvitations    | Guest-to-event assignment plus that event RSVP.             | Potentially guests × events; indexed by event. |
| guestAccessTokens   | Personalized guest invitation / RSVP link token hashes.     | Can rotate/revoke over time.                   |
| galleryLinks        | Main-gallery and event-specific QR/link capability tokens.  | One or more links per scope.                   |
| photos              | Photo metadata and Tigris object keys.                          | Largest growing collection.                    |
| tasks               | Shared wedding planning checklist.                          | One per Admin-created task; wedding-scoped.     |
| expenses            | Total payable and paid amount per expense.                  | One per expense/bill in V1.                    |
| emailJobs           | Durable queue for invitations and reminders.                | One per outbound message.                      |
| emailProviderEvents | Deduplicated provider delivery/bounce webhooks.             | One per provider event.                        |
| auditEvents         | Append-only history for sensitive management actions.       | Append-only; retention policy applies.         |

## 5. Detailed Collection Design
All fields marked “required” must be present at the point the record enters the corresponding valid state. Some records can be created in an incomplete state during a workflow, such as a photo marked PENDING_UPLOAD.

### 5.1 weddings
Stores one couple's wedding workspace and settings. A signed-in user creates it through onboarding; the server creates the creator's initial ADMIN membership. Partner and helper access is granted through controlled invitations.

| **Field**               | **Type**       | **Rules / Notes**                                                                      |
|-------------------------|----------------|----------------------------------------------------------------------------------------|
| \_id                    | ObjectId       | Primary identifier; referenced by all wedding-owned records.                           |
| name                    | String         | Required display name for the wedding.                                                 |
| slug                    | String         | Unique public routing slug; do not use as authorization.                               |
| couple                  | Object         | brideName and groomName; public display details, separate from account names.          |
| weddingDate             | String         | Required local calendar date in YYYY-MM-DD format.                                    |
| createdByUserId         | ObjectId       | User who created the workspace; initial Admin membership is created server-side.     |
| timezone                | String         | IANA timezone, default Asia/Kolkata.                                                   |
| currency                | String         | INR for V1.                                                                            |
| venue                   | Object         | name, address, optional GeoJSON Point \[longitude, latitude\]. Used for vendor search. |
| settings.maxPartySize   | Integer        | Fixed to 5 in V1, including primary invitee; do not configure per guest.               |
| settings.companionLimit | Integer        | Fixed to 4 in V1.                                                                      |
| settings.livestreamUrl  | String \| null | Unlisted YouTube link for main ceremony only.                                          |
| lifecycleState          | Enum           | ACTIVE, ARCHIVED, DELETION_REQUESTED, DELETED.                                         |
| archivedAt / deletedAt  | Date \| null   | Lifecycle timestamps.                                                                  |
| createdAt / updatedAt   | Date           | Required timestamps.                                                                   |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Many active workspaces may exist. Enforce unique slugs. The creator becomes the first Admin through the server-side onboarding operation; the partner joins as the second Admin through an invitation.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.2 users
Stores login identities for Admins and Managers only. Guests are not represented in this collection.

| **Field**             | **Type**     | **Rules / Notes**                                                  |
|-----------------------|--------------|--------------------------------------------------------------------|
| \_id                  | ObjectId     | User primary key.                                                  |
| displayName           | String       | Required name shown in the management UI.                          |
| email                 | String       | Email address used for account communication.                      |
| normalizedEmail       | String       | Trimmed and lowercased for case-insensitive uniqueness and lookup. |
| passwordHash          | String       | Argon2id hash recommended; never store or log the raw password.    |
| emailVerifiedAt       | Date \| null | Set after email verification.                                      |
| accountStatus         | Enum         | ACTIVE, SUSPENDED, PENDING_VERIFICATION.                           |
| lastLoginAt           | Date \| null | Optional security/support metadata.                                |
| createdAt / updatedAt | Date         | Required timestamps.                                               |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>An account alone does not grant wedding access. A user must have an ACTIVE membership. ADMIN membership creation is controlled by bootstrap; only an Admin can add/remove Manager membership.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.3 memberships
Associates a management user with the wedding and defines their role.

| **Field**                   | **Type**        | **Rules / Notes**                                   |
|-----------------------------|-----------------|-----------------------------------------------------|
| \_id                        | ObjectId        | Membership primary key.                             |
| weddingId                   | ObjectId        | Reference to weddings.\_id; required.               |
| userId                      | ObjectId        | Reference to users.\_id; required.                  |
| role                        | Enum            | ADMIN or MANAGER.                                   |
| status                      | Enum            | ACTIVE or REVOKED.                                  |
| grantedByUserId             | ObjectId        | Admin who granted the membership, where applicable. |
| grantedAt                   | Date            | Required grant timestamp.                           |
| revokedByUserId / revokedAt | ObjectId / Date | Set when a Manager is removed.                      |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Unique {weddingId, userId}; at most one ACTIVE ADMIN membership per user, enforced by a partial unique index on userId where role=ADMIN and status=ACTIVE. A Manager cannot create, remove, demote or promote memberships. In V1, Admin-to-Admin removal or role changes are not exposed in the application.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.3.1 membershipInvitations
Stores an invitation to join exactly one workspace. Only an active Admin can create invitations; the server selects the allowed role. The raw token is shown once to the inviter (or delivered by email when configured); only its hash is stored. On acceptance, the authenticated account email must match the normalized invited email. The invitation is single-use and expires.

| **Field**             | **Type**       | **Rules / Notes**                                                 |
|-----------------------|----------------|-------------------------------------------------------------------|
| _id                   | ObjectId       | Invitation primary key.                                           |
| weddingId             | ObjectId       | Required workspace scope.                                         |
| normalizedEmail       | String         | Target account email, normalized before matching.                 |
| role                  | Enum           | ADMIN for the partner or MANAGER for a helper.                    |
| tokenHash             | String         | SHA-256 hash of a cryptographically random token; unique.         |
| invitedByUserId       | ObjectId       | Active Admin who created the invitation.                          |
| createdAt / expiresAt | Date           | Expiring invitation; use TTL cleanup after the expiry time.       |
| acceptedAt / revokedAt| Date \| null  | Single-use acceptance or early revocation state.                  |

### 5.4 sessions
Supports revocable management sessions. This is recommended over relying solely on long-lived client-stored tokens.

| **Field**             | **Type**     | **Rules / Notes**                                                                       |
|-----------------------|--------------|-----------------------------------------------------------------------------------------|
| \_id                  | ObjectId     | Session record ID.                                                                      |
| userId                | ObjectId     | Reference to users.\_id.                                                                |
| sessionTokenHash      | String       | Hash of opaque random cookie token; unique. Raw token stays only in the browser cookie. |
| createdAt / expiresAt | Date         | Expiration required for TTL cleanup.                                                    |
| revokedAt             | Date \| null | Immediate server-side revocation.                                                       |
| lastSeenAt            | Date \| null | Optional, rate-limited activity timestamp.                                              |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Every protected request checks the current user account and membership. Removing a Manager revokes their sessions or makes membership status fail the next request.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.5 authTokens
Short-lived account tokens. V1 uses email-verification tokens; password-reset tokens are reserved for a future release. Not used for guest RSVP links.

| **Field**             | **Type**     | **Rules / Notes**                     |
|-----------------------|--------------|---------------------------------------|
| \_id                  | ObjectId     | Token record ID.                      |
| userId                | ObjectId     | Target account.                       |
| tokenHash             | String       | Hash only; unique.                    |
| tokenType             | Enum         | EMAIL_VERIFICATION or PASSWORD_RESET. |
| createdAt / expiresAt | Date         | expiresAt required; use TTL index.    |
| consumedAt            | Date \| null | Prevents replay after successful use. |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Each token is single-use, time-limited and invalidated after successful consumption. A reset token must never grant dashboard access by itself.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.6 events
Stores one record per wedding function such as haldi, mehendi, mata ki chowki, wedding or bidaai.

| **Field**                         | **Type**     | **Rules / Notes**                                                         |
|-----------------------------------|--------------|---------------------------------------------------------------------------|
| \_id                              | ObjectId     | Event primary key.                                                        |
| weddingId                         | ObjectId     | Required wedding reference.                                               |
| slug                              | String       | Stable event identifier within this wedding.                              |
| name                              | String       | Required display name.                                                    |
| status                            | Enum         | DRAFT, PUBLISHED, CANCELLED, ARCHIVED.                                    |
| startAt / endAt                   | Date \| null | Stored as UTC instants; validate endAt \> startAt when both are provided. |
| venue                             | Object       | Optional event-specific name/address; otherwise use wedding venue.        |
| description                       | String       | Optional guest-facing information and instructions.                       |
| createdByUserId / updatedByUserId | ObjectId     | Management actor references.                                              |
| createdAt / updatedAt             | Date         | Required timestamps.                                                      |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Do not physically delete an event with invitations/RSVPs. Mark it CANCELLED or ARCHIVED so prior records and audit history remain meaningful.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.7 guests
Stores one primary invited person/contact. It contains no login credentials. The guest has one global party-size declaration shared across their event RSVPs.

| **Field**                         | **Type**        | **Rules / Notes**                                                                |
|-----------------------------------|-----------------|----------------------------------------------------------------------------------|
| \_id                              | ObjectId        | Guest primary key.                                                               |
| weddingId                         | ObjectId        | Required wedding reference.                                                      |
| displayName                       | String          | Required name for management views.                                              |
| email                             | String          | Required for invitations and reminders.                                          |
| normalizedEmail                   | String          | Trimmed/lowercased duplicate key.                                                |
| status                            | Enum            | ACTIVE or ARCHIVED.                                                              |
| emailStatus                       | Enum            | ACTIVE, BOUNCED, SUPPRESSED; block repeat sends for hard bounce/complaint.       |
| displayNameNormalized             | String          | Normalized display name for search/sort; not an identity key.                    |
| partySize                         | Integer \| null | Guest-declared total party size including primary invitee, 1–5; set during RSVP. |
| createdByUserId / updatedByUserId | ObjectId        | Management actor references.                                                     |
| createdAt / updatedAt             | Date            | Required timestamps.                                                             |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Assumption to confirm before enforcing the unique index: one normalized email represents one primary invitee/contact per wedding. If a household shares an email but needs independent RSVP records, this uniqueness rule must be revised before launch.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.8 eventInvitations
The central RSVP collection. There is one record for each guest/event pair that is invited. A record combines assignment state and the guest response for that event.

| **Field**                            | **Type**        | **Rules / Notes**                                                                                                                     |
|--------------------------------------|-----------------|---------------------------------------------------------------------------------------------------------------------------------------|
| \_id                                 | ObjectId        | Invitation assignment primary key.                                                                                                    |
| weddingId                            | ObjectId        | Required wedding reference.                                                                                                           |
| guestId                              | ObjectId        | Reference to guests.\_id.                                                                                                             |
| eventId                              | ObjectId        | Reference to events.\_id.                                                                                                             |
| state                                | Enum            | ACTIVE or REVOKED; keeps historical assignment state.                                                                                 |
| rsvpStatus                           | Enum            | NOT_RESPONDED, ATTENDING, DECLINED.                                                                                                   |
| attendanceCount                      | Integer \| null | Total party members attending this event, including primary invitee; 1–partySize for ATTENDING; 0 for DECLINED; null before response. |
| assignedByUserId                     | ObjectId        | Management actor who assigned the event.                                                                                              |
| assignedAt / respondedAt / updatedAt | Date            | Assignment and response timestamps.                                                                                                   |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Unique {weddingId, guestId, eventId}. Re-inviting the same guest to the same event reactivates/updates the record rather than creating a duplicate. Email delivery status lives in emailJobs, not here.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.9 guestAccessTokens
Stores capabilities for personalized guest invitation and RSVP links. Guests do not have passwords or sessions.

| **Field**              | **Type**     | **Rules / Notes**                                                |
|------------------------|--------------|------------------------------------------------------------------|
| \_id                   | ObjectId     | Token record ID.                                                 |
| weddingId              | ObjectId     | Required for scope checks.                                       |
| guestId                | ObjectId     | Guest this token resolves to.                                    |
| tokenHash              | String       | SHA-256 hash of a high-entropy random bearer token; unique.      |
| scope                  | Enum         | INVITATION_AND_RSVP only for V1.                                 |
| createdAt / expiresAt  | Date         | Optional explicit expiration; check wedding lifecycle every use. |
| revokedAt / lastUsedAt | Date \| null | Rotation/revocation and basic security telemetry.                |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Never store or log the raw link token. The link may show only the guest’s assigned events and must not expose another guest’s data.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.10 galleryLinks
Represents a QR code or shareable link for either one event gallery or the main gallery.

| **Field**                         | **Type**         | **Rules / Notes**                                                 |
|-----------------------------------|------------------|-------------------------------------------------------------------|
| \_id                              | ObjectId         | Gallery link record ID.                                           |
| weddingId                         | ObjectId         | Required wedding reference.                                       |
| scopeType                         | Enum             | EVENT or MAIN.                                                    |
| eventId                           | ObjectId \| null | Required for EVENT scope; null for MAIN scope.                    |
| tokenHash                         | String           | Hash of random bearer token; unique.                              |
| allowedActions                    | Array\<Enum\>    | Only VIEW and UPLOAD in V1; never include DELETE for guest links. |
| status                            | Enum             | ACTIVE or REVOKED.                                                |
| createdByUserId                   | ObjectId         | Manager who generated the link/QR.                                |
| createdAt / expiresAt / revokedAt | Date             | Expiration is optional; revocation must take effect immediately.  |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Anyone holding the link can view and upload. If a MAIN link is used to upload, the guest must select a valid event album. Link secrecy is not equivalent to identity verification.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.11 photos
Stores metadata and state for photos whose bytes are stored in Tigris.

| **Field**                                             | **Type**              | **Rules / Notes**                                                                                                      |
|-------------------------------------------------------|-----------------------|------------------------------------------------------------------------------------------------------------------------|
| \_id                                                  | ObjectId              | Photo record ID.                                                                                                       |
| weddingId / eventId                                   | ObjectId              | Required references; eventId is selected by event QR or main-gallery upload flow.                                      |
| objectKey                                             | String                | Private Tigris object key; unique within wedding. Do not treat a public URL as authority.                                  |
| contentType                                           | String                | Allowlist compatible image types; validate using file inspection, not only browser claims.                             |
| sizeBytes                                             | Integer               | Must be within configured per-file maximum.                                                                            |
| width / height                                        | Integer               | Optional dimensions recorded after verification.                                                                       |
| checksumSha256                                        | String                | Optional integrity/deduplication aid.                                                                                  |
| status                                                | Enum                  | PENDING_UPLOAD, ACTIVE, UPLOAD_FAILED, DELETED.                                                                        |
| createdAt / verifiedAt / uploadIntentExpiresAt        | Date                  | ACTIVE only after server verifies the Tigris object. Expired pending uploads must be cleaned up.                           |
| deletedAt / deletedByUserId                           | Date / ObjectId       | Set for administrative deletion; remove bytes asynchronously from Tigris.                                                  |
| cleanupState / cleanupAttempts / cleanupNextAttemptAt | Enum / Integer / Date | Tracks retryable Tigris deletion: PENDING, PROCESSING, RETRY_WAIT or COMPLETED. Use a worker lease and idempotent deletes. |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Guest clients never receive delete capability. A photo is not visible in the gallery until upload completion is verified and metadata is committed. Failed/incomplete uploads must not appear in normal gallery queries. After deletion, set cleanupState=PENDING and let a retryable worker remove the Tigris object; keep the MongoDB record for audit/reconciliation.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.11.1 tasks

Stores the couple's shared to-do items. Every record belongs to one wedding and is queried only after the server validates the caller's active Admin membership.

| **Field** | **Type** | **Rules / Notes** |
|---|---|---|
| `_id` | ObjectId | Task primary key. |
| `weddingId` | ObjectId | Required reference to `weddings._id`; all reads and writes include this scope. |
| `title` | String | Required, trimmed, 2–140 characters. |
| `dueDate` | String | null | Optional local calendar date in `YYYY-MM-DD` format. |
| `status` | Enum | `OPEN` or `COMPLETED`. |
| `createdByUserId` | ObjectId | Admin who added the task. |
| `completedAt` | Date | null | Set when completed; cleared when reopened. |
| `createdAt` / `updatedAt` | Date | Required timestamps. |

**Index:** `{weddingId: 1, status: 1, dueDate: 1, createdAt: -1}` supports wedding-scoped task listing. The V1 UI allows Admins to remove their wedding's tasks; Managers cannot list or mutate tasks.

### 5.12 expenses
Tracks bill-level total payable and amount paid. V1 deliberately does not store a separate payment transaction history.

| **Field**                         | **Type**       | **Rules / Notes**                                                                                     |
|-----------------------------------|----------------|-------------------------------------------------------------------------------------------------------|
| \_id                              | ObjectId       | Expense primary key.                                                                                  |
| weddingId                         | ObjectId       | Required wedding reference.                                                                           |
| category                          | Enum/String    | Venue, catering, photography, decorations, clothing, travel, gifts, other; allow a small defined set. |
| description                       | String         | Required concise description.                                                                         |
| vendorName                        | String \| null | Optional vendor/recipient display name.                                                               |
| expenseDate                       | Date           | Date associated with the expense.                                                                     |
| totalPayablePaise                 | Integer        | Non-negative amount in INR paise.                                                                     |
| amountPaidPaise                   | Integer        | 0 \<= amountPaidPaise \<= totalPayablePaise.                                                          |
| notes / receiptObjectKey          | String \| null | Optional notes and optional private Tigris receipt reference.                                             |
| status                            | Enum           | ACTIVE or VOID; prefer voiding to preserve audit history.                                             |
| createdByUserId / updatedByUserId | ObjectId       | Management actor references.                                                                          |
| createdAt / updatedAt             | Date           | Required timestamps.                                                                                  |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>pendingPaise = totalPayablePaise - amountPaidPaise. Compute this in the service/query response rather than storing a second mutable value. Do not use floating-point currency values.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.13 emailJobs
Durable outbox/queue: one document per outbound message to one recipient. Provider batch requests group jobs but do not merge their individual status records.

| **Field**                          | **Type**          | **Rules / Notes**                                                              |
|------------------------------------|-------------------|--------------------------------------------------------------------------------|
| \_id                               | ObjectId          | Job ID.                                                                        |
| weddingId                          | ObjectId          | Required wedding reference.                                                    |
| jobType                            | Enum              | INVITATION, RSVP_REMINDER, EVENT_REMINDER, MANAGER_ACCESS, PASSWORD_RESET.     |
| recipientEmail / normalizedEmail   | String            | Required recipient and normalized comparison form.                             |
| guestId                            | ObjectId \| null  | Guest reference where applicable.                                              |
| eventIds                           | Array\<ObjectId\> | Functions represented by this message.                                         |
| templateKey                        | String            | Template identifier; avoid storing rendered secrets in plain text.             |
| status                             | Enum              | QUEUED, PROCESSING, ACCEPTED, DELIVERED, RETRY_WAIT, FAILED_FINAL, SUPPRESSED. |
| attemptCount / nextAttemptAt       | Integer / Date    | Retry bookkeeping with exponential backoff.                                    |
| lockExpiresAt / workerId           | Date / String     | Atomic job lease to prevent concurrent workers processing the same job.        |
| idempotencyKey                     | String            | Unique logical send key. Manual resend uses a deliberate new send key.         |
| providerMessageId / lastErrorCode  | String \| null    | Provider correlation and sanitized failure code.                               |
| createdAt / updatedAt / acceptedAt | Date              | Lifecycle timestamps.                                                          |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Store one job for each recipient so failures can be retried and reported individually. If a queued invitation needs a bearer token before send, keep the raw token out of normal fields/logs; use a narrowly scoped encrypted temporary payload or rotate/reissue on retry, and scrub temporary secret material after provider acceptance.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.14 emailProviderEvents
Stores normalized delivery, bounce, complaint and other supported email webhooks for idempotent processing.

| **Field**                             | **Type**    | **Rules / Notes**                                                       |
|---------------------------------------|-------------|-------------------------------------------------------------------------|
| \_id                                  | ObjectId    | Database record ID.                                                     |
| provider                              | String      | Provider key, e.g. RESEND.                                              |
| providerEventId                       | String      | Unique event identifier from provider.                                  |
| providerMessageId                     | String      | Links to the corresponding email job.                                   |
| eventType                             | Enum/String | DELIVERED, BOUNCED, COMPLAINED, DEFERRED, etc., depending on provider.  |
| occurredAt / receivedAt / processedAt | Date        | Provider and system timestamps.                                         |
| recipientEmail                        | String      | Optional normalized recipient for troubleshooting.                      |
| safeSummary                           | Object      | Sanitized, bounded metadata; do not retain unnecessary raw payload/PII. |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Verify provider webhook signatures before writing. Use unique {provider, providerEventId} and apply status transitions idempotently. Hard bounces/complaints should suppress further routine mail.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.15 auditEvents
Append-only trail for sensitive actions that affect access, financial records, deletion or wedding lifecycle.

| **Field**             | **Type**          | **Rules / Notes**                                                                      |
|-----------------------|-------------------|----------------------------------------------------------------------------------------|
| \_id                  | ObjectId          | Audit record ID.                                                                       |
| weddingId             | ObjectId          | Required wedding scope.                                                                |
| actorUserId           | ObjectId \| null  | Authenticated Admin/Manager; null only for explicit system jobs.                       |
| action                | String            | E.g. MANAGER_ADDED, MANAGER_REMOVED, PHOTO_DELETED, EXPENSE_UPDATED, WEDDING_ARCHIVED. |
| targetType / targetId | String / ObjectId | Affected collection/entity.                                                            |
| occurredAt            | Date              | Server time.                                                                           |
| requestId             | String \| null    | Correlation ID for troubleshooting.                                                    |
| safeMetadata          | Object            | Minimal before/after summary; never include passwords, raw tokens or secrets.          |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Collection rules</strong></p>
<p>Application code must not expose update/delete operations for audit records to normal users. Retention and export must be defined before hard deletion.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## 6. Relationship and Cardinality Rules
| **Relationship**           | **Cardinality**                        | **Enforcement**                                                                         |
|----------------------------|----------------------------------------|-----------------------------------------------------------------------------------------|
| weddings → events          | 1 to many                              | events.weddingId; index by weddingId and startAt/status.                                |
| weddings → guests          | 1 to many                              | guests.weddingId; unique normalized email assumption within wedding.                    |
| users → memberships        | 1 to many                              | memberships.userId; unique weddingId + userId.                                          |
| guests \<-\> events        | Many-to-many                           | eventInvitations is the join collection; unique guestId + eventId per wedding.          |
| guest → guestAccessTokens  | 1 to many over time                    | Token rotation/revocation; only one or the latest active token should normally be used. |
| event → photos             | 1 to many                              | photos.eventId and status/createdAt index; bytes stored in Tigris.                          |
| galleryLinks → event scope | One link to one event or whole gallery | scopeType controls whether eventId is required.                                         |
| wedding → expenses         | 1 to many                              | expenses.weddingId; monetary amount invariants checked on every write.                  |
| emailJob → provider events | 1 to many                              | Correlate by providerMessageId; webhook IDs deduplicated.                               |

## 7. Index Plan
Create indexes before production data imports. Validate high-traffic queries with MongoDB explain plans after representative seed data is loaded.

| **Collection**      | **Index**                                                        | **Purpose**                                                        |
|---------------------|------------------------------------------------------------------|--------------------------------------------------------------------|
| weddings            | { slug: 1 } UNIQUE                                               | Resolve workspace and public landing-page slugs; slug is not authorization. |
| users               | { normalizedEmail: 1 } UNIQUE                                    | Management account login and duplicate prevention.                 |
| memberships         | { weddingId: 1, userId: 1 } UNIQUE                               | One membership per user per wedding.                               |
| memberships         | { userId: 1 } UNIQUE, partial on ACTIVE ADMIN                    | Prevent an account from creating or joining a second couple-owned wedding as Admin; Manager access to other weddings remains allowed. |
| memberships         | { weddingId: 1, role: 1, status: 1 }                             | List active Admins or Managers.                                    |
| membershipInvitations | { tokenHash: 1 } UNIQUE                                         | Resolve an invite token without storing the raw token.             |
| membershipInvitations | { expiresAt: 1 } TTL                                             | Remove expired workspace invitations automatically.               |
| sessions            | { sessionTokenHash: 1 } UNIQUE                                   | Resolve opaque session cookie.                                     |
| sessions            | { expiresAt: 1 } TTL                                             | Delete expired sessions automatically.                             |
| authTokens          | { tokenHash: 1 } UNIQUE                                          | Resolve verification/reset token.                                  |
| authTokens          | { expiresAt: 1 } TTL                                             | Remove expired one-time tokens.                                    |
| events              | { weddingId: 1, slug: 1 } UNIQUE                                 | Resolve event links and prevent duplicate slugs.                   |
| events              | { weddingId: 1, status: 1, startAt: 1 }                          | Upcoming events and dashboard.                                     |
| guests              | { weddingId: 1, normalizedEmail: 1 } UNIQUE\*                    | Duplicate prevention; \*requires shared-email policy confirmation. |
| guests              | { weddingId: 1, status: 1, displayNameNormalized: 1 }            | Paginated guest search/sort.                                       |
| eventInvitations    | { weddingId: 1, guestId: 1, eventId: 1 } UNIQUE                  | Prevent duplicate guest/event assignment.                          |
| eventInvitations    | { weddingId: 1, eventId: 1, state: 1, rsvpStatus: 1 }            | Event roster, pending RSVP and headcount queries.                  |
| guestAccessTokens   | { tokenHash: 1 } UNIQUE                                          | Resolve guest invitation link.                                     |
| guestAccessTokens   | { guestId: 1, revokedAt: 1 }                                     | List/revoke guest tokens.                                          |
| galleryLinks        | { tokenHash: 1 } UNIQUE                                          | Resolve QR/link token.                                             |
| galleryLinks        | { weddingId: 1, eventId: 1, status: 1 }                          | Manage event gallery links.                                        |
| photos              | { weddingId: 1, eventId: 1, status: 1, createdAt: -1, \_id: -1 } | Paginated album display in stable order.                           |
| photos              | { weddingId: 1, objectKey: 1 } UNIQUE                            | Prevent duplicate object references.                               |
| photos              | { status: 1, cleanupState: 1, cleanupNextAttemptAt: 1 }          | Find incomplete uploads and retryable Tigris cleanup work.             |
| expenses            | { weddingId: 1, status: 1, expenseDate: -1 }                     | Expense list and totals.                                           |
| expenses            | { weddingId: 1, status: 1, category: 1, expenseDate: -1 }        | Category filtering and reporting.                                  |
| emailJobs           | { idempotencyKey: 1 } UNIQUE                                     | Prevent accidental duplicate message jobs.                         |
| emailJobs           | { status: 1, nextAttemptAt: 1, createdAt: 1 }                    | Select queued and retryable jobs.                                  |
| emailJobs           | { status: 1, lockExpiresAt: 1 }                                  | Recover jobs from an expired worker lease.                         |
| emailProviderEvents | { provider: 1, providerEventId: 1 } UNIQUE                       | Idempotent webhook processing.                                     |
| auditEvents         | { weddingId: 1, occurredAt: -1 }                                 | Recent audit timeline.                                             |
| auditEvents         | { weddingId: 1, targetType: 1, targetId: 1, occurredAt: -1 }     | History for one target record.                                     |

## 8. Validation and Business Invariants
### 8.1 Guest and event invitation rules
- A guest record requires displayName, email and normalizedEmail. Normalize email by trimming outer whitespace and applying lowercase for comparisons.
- A guest/event pair must exist only once. Repeated assignment should update/reactivate the existing eventInvitations record.
- Only ACTIVE events and guest records can receive new event invitation assignments.
- An RSVP token can only read/update the matching guest’s active event invitations. It cannot select an arbitrary guestId supplied by the browser.
- rsvpStatus = ATTENDING requires attendanceCount from 1 through partySize. DECLINED sets attendanceCount to 0. NOT_RESPONDED has no confirmed count.

### 8.2 Wedding-wide +4 companion limit
<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Recommended implementation model</strong></p>
<p>Store guests.partySize as the total party size including the primary invitee, between 1 and 5. This is a wedding-wide party limit, not a per-event companion allowance. Each event RSVP can confirm no more than that partySize. The attendee count is per event; do not sum counts across events to estimate unique people across the whole wedding.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

- If partySize is not set, the first RSVP page asks the guest to select a total party size from 1 to 5.
- When partySize is changed, validate that no existing ATTENDING event record has attendanceCount above the proposed value. Reject or require the guest to edit those responses first.
- Use a MongoDB transaction when one request changes both guests.partySize and eventInvitations RSVP state, so the party-size invariant cannot be partially applied.
- Because companion names are not collected, the system enforces numeric party size only; it cannot prove whether the exact same unnamed companions attended different functions. This limitation should be accepted explicitly.

### 8.3 Attendance calculations
For each event, compute the number of primary invitees invited by counting active eventInvitations records. Compute confirmed headcount by summing attendanceCount for records where state = ACTIVE and rsvpStatus = ATTENDING. Display these as separate metrics: “primary invitees” and “confirmed people attending.” Avoid a persistent counter in V1 unless load testing proves aggregation is insufficient.

### 8.4 Expense amount rules
- totalPayablePaise and amountPaidPaise are non-negative integers.
- amountPaidPaise must not exceed totalPayablePaise in V1. If a future workflow needs refunds/overpayments, model them explicitly instead of allowing negative pending amounts.
- pendingPaise = totalPayablePaise − amountPaidPaise; payment state can be derived as UNPAID, PARTIALLY_PAID or PAID.
- Update the amount fields in one atomic document update and write an auditEvents record for financial edits.

### 8.5 Photo state rules
| **Current state** | **Transition**      | **Rule**                                                                                                         |
|-------------------|---------------------|------------------------------------------------------------------------------------------------------------------|
| PENDING_UPLOAD    | ACTIVE              | Only after server-side completion verification confirms the Tigris object exists and meets expected constraints.     |
| PENDING_UPLOAD    | UPLOAD_FAILED       | When the upload is not completed within the allowed workflow window or verification fails.                       |
| ACTIVE            | DELETED             | Admin/Manager only. Hide immediately, record actor/audit, then delete Tigris object through a retryable cleanup job. |
| DELETED           | No guest transition | Guest cannot restore or delete. Restoration, if supported later, is an administrative operation.                 |

## 9. Example Documents
The examples are illustrative BSON/JavaScript-style documents. Use actual ObjectId and Date values in application code.

### 9.1 Guest record
> {  
> \_id: ObjectId("..."),  
> weddingId: ObjectId("..."),  
> displayName: "Rahul Sharma",  
> email: "rahul@example.com",  
> normalizedEmail: "rahul@example.com",  
> status: "ACTIVE",  
> emailStatus: "ACTIVE",  
> partySize: 5, // Rahul + up to four unnamed companions  
> createdByUserId: ObjectId("..."),  
> createdAt: ISODate("2026-10-19T10:00:00Z"),  
> updatedAt: ISODate("2026-10-19T10:00:00Z")  
> }

### 9.2 RSVP for one event
> {  
> \_id: ObjectId("..."),  
> weddingId: ObjectId("..."),  
> guestId: ObjectId("..."),  
> eventId: ObjectId("..."),  
> state: "ACTIVE",  
> rsvpStatus: "ATTENDING",  
> attendanceCount: 4, // total for this event, including Rahul  
> assignedByUserId: ObjectId("..."),  
> assignedAt: ISODate("2026-10-10T09:00:00Z"),  
> respondedAt: ISODate("2026-10-18T12:30:00Z"),  
> updatedAt: ISODate("2026-10-18T12:30:00Z")  
> }

### 9.3 Expense record
> {  
> \_id: ObjectId("..."),  
> weddingId: ObjectId("..."),  
> category: "CATERING",  
> description: "Main wedding catering",  
> vendorName: "Example Caterer",  
> expenseDate: ISODate("2026-11-01T00:00:00Z"),  
> totalPayablePaise: 10000000, // INR 1,00,000.00  
> amountPaidPaise: 3000000, // INR 30,000.00  
> status: "ACTIVE",  
> createdByUserId: ObjectId("..."),  
> createdAt: ISODate("2026-10-19T10:00:00Z"),  
> updatedAt: ISODate("2026-10-19T10:00:00Z")  
> // pendingPaise is calculated as 7000000, not stored  
> }

### 9.4 Photo metadata (file bytes remain in Tigris)
> {  
> \_id: ObjectId("..."),  
> weddingId: ObjectId("..."),  
> eventId: ObjectId("..."),  
> objectKey: "wedding/\<id\>/events/\<id\>/photos/\<random-id\>.jpg",  
> contentType: "image/jpeg",  
> sizeBytes: 4281934,  
> status: "ACTIVE",  
> createdAt: ISODate("2026-11-01T11:20:00Z"),  
> verifiedAt: ISODate("2026-11-01T11:20:04Z")  
> }

### 9.5 Email job
> {  
> \_id: ObjectId("..."),  
> weddingId: ObjectId("..."),  
> jobType: "RSVP_REMINDER",  
> recipientEmail: "rahul@example.com",  
> normalizedEmail: "rahul@example.com",  
> guestId: ObjectId("..."),  
> eventIds: \[ObjectId("...")\],  
> templateKey: "rsvp-reminder-v1",  
> status: "QUEUED",  
> attemptCount: 0,  
> nextAttemptAt: ISODate("2026-10-20T03:00:00Z"),  
> idempotencyKey: "reminder:\<guest\>:\<event\>:\<type\>:\<window\>",  
> createdAt: ISODate("2026-10-19T10:00:00Z")  
> }

## 10. Core Data Flows
### 10.1 Create and assign a guest
> **1.** Admin/Manager submits guest name and email; server normalizes email and checks the unique index.
>
> **2.** If a matching guest exists, return the existing record for review; do not silently create a duplicate.
>
> **3.** Create or update one eventInvitations record for every selected event, in a transaction if assignment changes must be all-or-nothing.
>
> **4.** Create one emailJobs record for the invitation message. The email may list all events currently assigned to that guest.
>
> **5.** Send through the background processor in provider-compatible batches; track message status separately from RSVP state.

### 10.2 RSVP submission
> **1.** Resolve the opaque guestAccessToken by hashing the presented token; reject unknown, expired, revoked or archived-workspace tokens.
>
> **2.** Load guest record and its active eventInvitations. Return only assigned events and the necessary event details.
>
> **3.** Validate partySize (1–5) and event-specific attendanceCount against all existing attending RSVP records.
>
> **4.** Apply the guest party-size update and event RSVP changes atomically where they span documents; use conditional updates/transactions to prevent race conditions.
>
> **5.** Return updated per-event RSVP statuses and event headcounts. Do not expose the private guest roster.

### 10.3 Secure photo upload to Tigris
> **1.** Guest opens an event-specific QR/link. The server validates galleryLinks token and confirms VIEW/UPLOAD capability.
>
> **2.** Browser requests an upload intent with the expected file type and size. The server creates a PENDING_UPLOAD photo record with a random, non-guessable Tigris objectKey.
>
> **3.** Server returns a short-lived presigned PUT URL scoped to that object and expected operation. Browser uploads bytes directly to the private Tigris bucket.
>
> **4.** Browser calls a completion endpoint. Server verifies the object exists and checks size/content metadata; on success, mark photo ACTIVE.
>
> **5.** Gallery queries only ACTIVE photos. Authorized view requests receive a short-lived read URL or equivalent image-delivery authorization.
>
> **6.** If Admin/Manager deletes a photo, mark it DELETED immediately, audit it, and queue idempotent Tigris cleanup. Guests never receive a DELETE URL or permission.

### 10.4 Invitation batching and reminders
> **1.** Create one emailJobs document per recipient with a unique idempotencyKey before calling the provider.
>
> **2.** Workers atomically claim jobs using status plus a short lease. Expired leases can be reclaimed after a worker crash.
>
> **3.** Group jobs into provider-supported batches (for example, up to 100 messages where the chosen provider supports that request size).
>
> **4.** Retry transient failures with exponential backoff and jitter; do not retry permanent bounces/complaints automatically.
>
> **5.** Verify webhook signatures and deduplicate provider events using providerEventId. Webhook retries must not create duplicate state transitions.
>
> **6.** Reminder dedupe key should encode guest + event + reminder type + scheduled window. A deliberate manual resend gets a new idempotency key.

## 11. Access Control by Collection
| **Collection / action**       | **Admin**                                                     | **Manager**                                      | **Guest link**                                       |
|-------------------------------|---------------------------------------------------------------|--------------------------------------------------|------------------------------------------------------|
| weddings settings / lifecycle | Read/write; archive/delete                                    | Read; limited wedding details edit if allowed    | No direct record access                              |
| users / memberships           | Manage Manager memberships; no Admin self-demotion flow in V1 | Read own identity; cannot change roles           | None                                                 |
| events                        | Create/edit/cancel/archive                                    | Create/edit/cancel/archive                       | Read assigned event data via RSVP link only          |
| guests / eventInvitations     | Full guest/RSVP management                                    | Full guest/RSVP management                       | Read/update own RSVP only                            |
| galleryLinks                  | Create/revoke                                                 | Create/revoke                                    | Use link within scope; cannot create or revoke links |
| photos                        | View/upload/delete                                            | View/upload/delete                               | View/upload only; no delete                          |
| expenses                      | Read/create/edit/void                                         | Read/create/edit/void                            | None                                                 |
| emailJobs / provider events   | View delivery status and retry permitted failures             | View status and send reminders                   | No direct queue access                               |
| auditEvents                   | Read                                                          | Read only if product policy permits; cannot edit | None                                                 |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Authorization implementation rule</strong></p>
<p>Enforce access in server-side service/Route Handler logic using the authenticated membership, not by hiding buttons in the UI. For guest endpoints, validate the capability token and scope on every request. Never trust a guestId, weddingId, eventId or role supplied by the browser without validating it against the token/session.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## 12. Archival, Deletion and Retention
The Admin-controlled lifecycle has database and object-storage implications. Archiving is reversible; deletion is a multi-step workflow.

| **Action**            | **Database behavior**                                                            | **External side effect**                                                                     |
|-----------------------|----------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|
| Archive wedding       | Set lifecycleState=ARCHIVED, archivedAt; block new edits/uploads as appropriate. | Stop invitation/reminder jobs; revoke public access tokens/links if archive policy requires. |
| Request deletion      | Set DELETION_REQUESTED; block new writes; record audit event.                    | Begin controlled cleanup workflow after any required confirmation/retention period.          |
| Photo delete          | Set photo status=DELETED and record deletedAt/deletedByUserId.                   | Queue Tigris deletion with retries; gallery hides it immediately.                                |
| Hard delete workspace | Delete/anonymize documents in dependency-aware order after policy check.         | Delete Tigris objects and receipts; ensure backups follow retention policy.                      |

- Never rely on deleting the MongoDB photos record alone; the corresponding Tigris object must also be removed.
- Keep audit records long enough to explain sensitive changes. Do not retain raw tokens, passwords or unnecessary personal data in audit metadata.
- Define backup retention before offering irreversible “delete forever” behavior. Deleted data may remain in backups until backup expiry unless a stronger purge process is implemented.

## 13. Performance and Scale Assumptions
| **Dimension**      | **Planning target**                          | **Design response**                                                                                  |
|--------------------|----------------------------------------------|------------------------------------------------------------------------------------------------------|
| Primary guests     | Up to 5,000                                  | Paginated queries, normalized-email index, no single huge guest document.                            |
| Functions          | Dozens at most for V1 planning               | One eventInvitations record per guest/event pair; compound index supports roster and RSVP dashboard. |
| Photo volume       | Initial planning reference: 15,000 photos    | Store bytes in Tigris; metadata indexed by event, status and creation time.                              |
| Gallery visitors   | 100 concurrent visitors as a starting target | Short-lived image URLs, pagination and cache/CDN strategy.                                           |
| Concurrent uploads | 25 simultaneous uploads as a starting target | Direct browser-to-Tigris uploads; rate-limited upload-intent endpoint.                                   |
| Email campaign     | Up to 5,000 primary invitees in batches      | Durable jobs, provider batch requests, retries and per-message status.                               |

These are capacity-planning assumptions, not performance guarantees. Validate them with representative load and failure tests before the wedding. The database volume is modest at this scale; image delivery and email provider constraints are more likely to dominate burst behavior.

## 14. Build and Verification Sequence
> **1.** Create the MongoDB cluster and separate development, preview and production databases/credentials where practical.
>
> **2.** Implement shared ObjectId/Date/value helpers, input validation and server-only MongoDB access.
>
> **3.** Create collection validators and indexes; verify unique constraints using duplicate fixtures.
>
> **4.** Implement users, sessions, memberships and Admin-only Manager membership management.
>
> **5.** Implement weddings, events, guests, normalized email duplicate detection and eventInvitations.
>
> **6.** Implement RSVP invariants and transaction tests for partySize changes and concurrent response edits.
>
> **7.** Implement emailJobs worker claims, retries, idempotency and provider-event webhook verification.
>
> **8.** Implement galleryLinks, direct-to-Tigris upload intents, completion verification, private reads and Admin/Manager deletion.
>
> **9.** Implement expense records and paise calculations; test invalid, partial and fully paid amounts.
>
> **10.** Run load tests for guest-list queries, event counts, RSVP bursts and gallery metadata pagination; test backup restore and workspace archival/deletion.

## 15. Acceptance Tests for Database Correctness
| **Test**                                          | **Expected result**                                                                                     |
|---------------------------------------------------|---------------------------------------------------------------------------------------------------------|
| Insert same guest email twice after normalization | Second insert rejected by unique index; UI offers existing guest record.                                |
| Assign same guest to same event twice             | Unique index prevents duplicate; existing invitation record is updated/reactivated.                     |
| Manager attempts to add/remove Manager            | Server returns forbidden; no membership data changes.                                                   |
| Guest token requests another guestId              | Request denied; guest scope comes only from resolved token.                                             |
| RSVP attendanceCount exceeds partySize            | Validation/transaction rejects the write.                                                               |
| Lower partySize below existing attended count     | Change rejected or conflicting event responses must be reduced first.                                   |
| Two concurrent RSVP updates race                  | Transaction/conditional-write policy preserves valid party-size invariant; response remains consistent. |
| Guest attempts photo deletion                     | No delete capability; endpoint rejects request even if called directly.                                 |
| Photo upload never completes                      | Photo remains PENDING_UPLOAD then becomes failed/cleaned; never appears in gallery.                     |
| Email provider webhook replay                     | Unique provider event prevents duplicate processing.                                                    |
| Worker crashes while processing email job         | Expired lease allows retry; idempotency key avoids duplicate logical message creation.                  |
| Expense amountPaid \> totalPayable                | Write rejected; pending cannot become negative.                                                         |
| Workspace archived                                | Invitations/reminders and uploads stop according to lifecycle policy; data remains archived.            |

## 16. Open Assumptions to Confirm Before Implementation
| **Item**                     | **Proposed default**                                                                                                        | **Why it matters**                                                                                          |
|------------------------------|-----------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|
| Shared guest email addresses | One normalized email maps to one primary invitee/contact. Use companions for a shared household.                            | A unique index prevents duplicates but disallows two independent primary guest records with the same email. |
| Party-size declaration       | Guest sets a global partySize 1–5; each event RSVP has its own attendanceCount up to that value.                            | Companion names are not collected, so unique companion identity across events cannot be verified.           |
| Admin recovery               | The workspace creator is the first Admin; the partner is invited as the other Admin. Provide a controlled recovery path. | Avoid accidental loss of all administrator access.                                                          |
| Receipt attachments          | Optional; store files in private Tigris and a key in expenses.                                                                  | If receipts are excluded, remove receiptObjectKey and related upload flow from V1.                          |
| Guest link expiry            | Tokens remain active through wedding lifecycle unless revoked; optional explicit expiry can be configured.                  | A strict expiry that is too early can block late RSVP edits.                                                |
| Audit retention              | Keep audit data during archive retention; prune only under an explicit deletion/retention policy.                           | Supports traceability for role, photo and expense changes.                                                  |

## Appendix A. Index Creation Examples
Illustrative MongoDB shell syntax. Adapt collection/database names and verify indexes on a staging dataset before production rollout.

> db.weddings.createIndex({ slug: 1 }, { unique: true });
> db.users.createIndex({ normalizedEmail: 1 }, { unique: true });  
> db.memberships.createIndex({ weddingId: 1, userId: 1 }, { unique: true });  
> db.sessions.createIndex({ sessionTokenHash: 1 }, { unique: true });  
> db.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });  
> db.authTokens.createIndex({ tokenHash: 1 }, { unique: true });  
> db.authTokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });  
> db.events.createIndex({ weddingId: 1, slug: 1 }, { unique: true });  
> db.guests.createIndex({ weddingId: 1, normalizedEmail: 1 }, { unique: true });  
> db.eventInvitations.createIndex(  
> { weddingId: 1, guestId: 1, eventId: 1 }, { unique: true }  
> );  
> db.guestAccessTokens.createIndex({ tokenHash: 1 }, { unique: true });  
> db.galleryLinks.createIndex({ tokenHash: 1 }, { unique: true });  
> db.photos.createIndex({  
> weddingId: 1, eventId: 1, status: 1, createdAt: -1, \_id: -1  
> });  
> db.emailJobs.createIndex({ idempotencyKey: 1 }, { unique: true });  
> db.emailProviderEvents.createIndex(  
> { provider: 1, providerEventId: 1 }, { unique: true }  
> );

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Index migration warning</strong></p>
<p>The unique guests index assumes each normalized email identifies one primary guest/contact per wedding. If the product requires multiple independent guests sharing an email address, decide the alternate deduplication key before creating this unique index in production.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## Appendix B. Naming and State Conventions
| **Convention**   | **Rule**                                                                                        |
|------------------|-------------------------------------------------------------------------------------------------|
| Collection names | Plural camelCase (eventInvitations, emailJobs).                                                 |
| Field names      | camelCase. Use weddingId/guestId/eventId consistently.                                          |
| References       | ObjectId fields named \<entity\>Id.                                                             |
| Timestamps       | createdAt, updatedAt, respondedAt, verifiedAt and other explicit lifecycle timestamps.          |
| Enums            | Uppercase string values; validate in application and MongoDB schema validation where practical. |
| Money            | Integer paise, e.g. ₹30,000.00 = 3,000,000 paise.                                               |
| Public tokens    | High entropy random token in URL, hash only in MongoDB; never log raw token.                    |
| Deletion         | Soft-delete/void important records first; physical cleanup is a separate controlled job.        |

## Final Recommendation
Use the collections and indexes in this document as the V1 baseline. Before implementation, resolve the shared-email assumption and agree on the global partySize rule. Then implement collection validators, unique indexes and transactional RSVP rules early, because later application features depend on those invariants.
