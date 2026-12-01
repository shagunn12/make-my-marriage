# Make My Marriage — System Design Architecture

V1 technical architecture and implementation blueprint

| **Product scope**   | Many couples; one Admin wedding per account; up to 5,000 guests per wedding |
|---------------------|----------------------------------------------------------------------------|
| **Selected stack**  | Next.js + Node.js modular monolith, Vercel, MongoDB cluster, Cloudflare R2 |
| **User roles**      | Admin (bride and groom), Manager (family members), Guest (no account)      |
| **Document status** | Architecture proposal; provider-specific decisions clearly marked          |
| **Prepared**        | 16 October 2026                                                            |

*Design principle: keep the system simple for the family and guests, while making permissions, email delivery and photo uploads secure by design.*

## Executive Summary

Make My Marriage is a multi-wedding web application where each couple creates a private workspace to plan and coordinate events, guests, event-by-event RSVPs, vendor discovery, shared photographs, the main-ceremony livestream and actual expense tracking. Its architecture is a modular monolith: one Next.js application deployed on Vercel, with server-side Route Handlers and domain modules running on Node.js. MongoDB stores structured wedding data; Cloudflare R2 stores photo objects and optional receipts.

The service supports many couples overall, with one wedding website per couple. An account can hold only one active ADMIN membership and therefore cannot create another couple-owned wedding; Managers can be invited into other couples’ workspaces.

The architecture is deliberately not microservices-based. A single codebase keeps feature development, testing and deployment straightforward, while module boundaries keep authorization and business rules organized. External providers are integrated through server-side adapters so the application can replace an email or vendor provider without rewriting the core domain.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Recommended V1 principle</strong></p>
<p>Use MongoDB as the authoritative source for wedding records and job status; use R2 for file bytes; use short-lived, narrowly scoped URLs for uploads and viewing; and never give the browser storage credentials or photo-delete capability.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### Document Map

- 1\. Scope, goals and constraints
- 2\. Roles and authorization model
- 3\. Architecture overview and technology choices
- 4\. Application modules and repository structure
- 5\. Data model and indexes
- 6\. API boundaries
- 7\. Core request and workflow designs
- 8\. Authentication, security and privacy
- 9\. Email delivery, reminders and background jobs
- 10\. Deployment and environments
- 11\. Reliability, observability, backups and retention
- 12\. Capacity assumptions and verification plan
- 13\. Risks, open decisions and phased implementation
- Appendix A. Suggested API surface; Appendix B. References

## 1. Scope, Goals and Constraints

### 1.1 In scope for V1

- Many couple-owned wedding workspaces across the platform, with one active Admin wedding per account. Managers may help in other workspaces.
- Admin roles for the bride and groom. Admins can add or remove Managers; Managers cannot change Admin access or manage other Manager roles.
- Event setup; guest records; event-specific invitations; required per-event RSVP; and event attendance totals.
- Guest emails are mandatory for invitations and reminders. Guests do not create accounts.
- A fixed maximum of four additional attendees per primary guest across the wedding, with companion names not collected.
- A separate vendor-discovery page using the wedding venue location; discovery and contact only.
- Function-specific QR codes and a main gallery link. Anyone with a valid gallery link can view and upload photos; only Admins and Managers can delete them.
- Unlisted YouTube livestream for the main wedding ceremony only.
- Actual expense records with total payable, amount paid and calculated pending amount; no budget feature.
- Admin-controlled archive or deletion of the wedding workspace.

### 1.2 Explicitly out of scope

- Guest accounts, guest login or WhatsApp invitations in V1.
- Online vendor booking, vendor accounts, payments, favorites or shortlists.
- Built-in video streaming or livestreams for every function.
- Guest photo approval or guest photo deletion.
- Photo and video mixed uploads: V1 accepts photographs only.
- Budget planning, payment processing or transaction-level payment history.

### 1.3 Key architectural drivers

| **Driver**              | **Design implication**                                                                                      |
|-------------------------|-------------------------------------------------------------------------------------------------------------|
| Many weddings, many users | Every wedding-owned record and request is scoped to a workspace membership; prevent cross-workspace reads and writes. |
| Up to 5,000 guests      | Paginated lists, indexed queries, batched emails and load-tested RSVP endpoints.                            |
| Simple guest experience | No guest account; secure bearer links for RSVP and gallery access.                                          |
| Photo bursts            | Browser uploads directly to R2; application server handles authorization and metadata, not the photo bytes. |
| Sensitive permissions   | Server-side policy checks for every administrative mutation; Admin/Manager separation enforced centrally.   |
| Reliable reminders      | Persist message jobs before sending; retry safely; track provider delivery events.                          |

## 2. Roles and Authorization Model

<table>
<colgroup>
<col style="width: 33%" />
<col style="width: 33%" />
<col style="width: 33%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Role</strong></th>
<th><strong>What the role can do</strong></th>
<th><strong>What the role cannot do</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Admin<br />
Bride / Groom</td>
<td>Full wedding administration; create/edit events; manage guests and RSVPs; manage gallery; manage expenses; configure livestream; add/remove Managers; archive or delete workspace.</td>
<td>An Admin must not be removable or demoted through Manager permissions. Admin-to-Admin removal is not part of V1.</td>
</tr>
<tr class="even">
<td>Manager<br />
Family member</td>
<td>Manage events, guest list, event invitations, RSVP tracking, reminders, gallery administration and expenses. Discover vendors.</td>
<td>Cannot add/remove Managers; cannot modify Admin roles; cannot change core account permissions.</td>
</tr>
<tr class="odd">
<td>Guest<br />
No account</td>
<td>Open personalized invitation, view assigned events, submit/update event RSVPs, enter companion counts, view/upload gallery photos, watch the provided YouTube link.</td>
<td>Cannot view the private guest list or expense data; cannot access management pages; cannot delete any photo.</td>
</tr>
</tbody>
</table>

### 2.1 Management account lifecycle

- Management authentication uses email and password. Passwords are stored only as strong one-way hashes; raw passwords are never stored.
- The initial Admin accounts are established using a controlled bootstrap procedure. The application must not expose public self-service Admin assignment.
- Recommended Manager onboarding: an Admin invites a verified email address; the person activates or signs in to an account; the server assigns the Manager membership after validating the invitation.
- Admins can revoke a Manager membership. Revocation must invalidate active sessions or cause the role to be rechecked on the next protected request.
- Each protected request resolves the current wedding membership and role on the server. The client must never be able to submit its own role as proof of authorization.

### 2.2 Permission enforcement

Use a central authorization layer (for example, requireSession(), requireWeddingMembership(), requireRole(ADMIN)) and call it from every protected service or Route Handler. UI hiding is a usability aid only; it is not a security control.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Role rule</strong></p>
<p>ADMIN can manage MANAGER membership. MANAGER can manage wedding data but cannot change role assignments. Guest capabilities are limited to the actions proven by a valid guest-specific or gallery link.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## 3. Architecture Overview and Technology Choices

<img src="assets/system-design/media/image1.png" style="width:6.65in;height:2.66383in" />

*Figure 1. Logical architecture. R2 object access is mediated by short-lived signed URLs; application secrets remain server-side.*

### 3.1 Selected stack

| **Layer**        | **Decision**                                                | **Responsibility**                                                                                                                                                                                                            |
|------------------|-------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Web + server     | Next.js App Router on Node.js                               | Landing page, login, role-based dashboards, guest invitation/RSVP pages, Route Handlers and server-side services. Next.js Route Handlers support standard HTTP methods and fit the proposed single-codebase API model \[R1\]. |
| Hosting          | Vercel                                                      | Build/deploy Next.js, environments, server-side functions and scheduled endpoint invocation where appropriate.                                                                                                                |
| Database         | MongoDB cluster; MongoDB Atlas recommended                  | Structured domain records, status transitions, audit events, invitation/email jobs and indexes.                                                                                                                               |
| Object storage   | Cloudflare R2                                               | Original images, derived thumbnails (if generated), and optional expense receipts. Bucket should remain private.                                                                                                              |
| Email            | Resend proposed, behind an adapter                          | Transactional invitations, reminders, delivery callbacks and bounce tracking. Provider selection can be confirmed during implementation.                                                                                      |
| Background jobs  | Durable job/outbox pattern; runner provider/plan to confirm | Batch delivery, retries, reminder scheduling, cleanup and optional thumbnail processing.                                                                                                                                      |
| Vendor discovery | External places/search API; provider TBD                    | Search nearby vendors around venue coordinates; keep API keys on the server.                                                                                                                                                  |
| Livestream       | YouTube unlisted broadcast                                  | Store and display the main ceremony stream link; V1 does not host video itself.                                                                                                                                               |

### 3.2 Architectural style

Use a modular monolith. The same deployable application contains domain modules with clear boundaries. Avoid microservices, a separately deployed Express server and a dedicated media backend in V1 unless measured needs justify them.

Inside Next.js, prefer Server Components for read-heavy pages where appropriate and Route Handlers for API-style operations, webhooks and machine-to-machine endpoints. Keep database access and secrets in server-only modules. Do not import server-only database or storage code into client components.

### 3.3 Core principles

- MongoDB is the source of truth for users, memberships, invitations, RSVP statuses, photo metadata, expenses and job state.
- R2 is the source of truth for file bytes. Store an object key in MongoDB, not the raw file content.
- All external provider access goes through server-side adapters with timeouts, safe error handling and secrets stored as environment variables.
- Use pagination, server-side filtering and indexes for all potentially large lists.
- Use idempotent mutations and durable job records so retries do not create duplicate invitations or corrupt counts.

## 4. Application Modules and Repository Structure

| **Module**     | **Responsibilities**                                                         | **Primary data**                            |
|----------------|------------------------------------------------------------------------------|---------------------------------------------|
| auth           | Login/logout, sessions, bootstrap and email verification; password reset is future scope. | users, memberships, authTokens              |
| access-control | Admin/Manager policies; guest-link capability checks.                        | memberships, invitationTokens, galleryLinks |
| wedding        | Wedding identity, venue, theme, lifecycle, archive/delete controls.          | weddings                                    |
| events         | Create/edit/remove functions; event dates and venue details.                 | events                                      |
| guests         | Guest contact details, duplicate detection, event assignments.               | guests, eventInvitations                    |
| rsvp           | Per-event RSVP and companion-count constraints; attendance summaries.        | eventInvitations / RSVP fields              |
| notifications  | Email templates, queue creation, delivery callbacks and reminders.           | emailJobs, emailEvents                      |
| gallery        | QR scopes, upload intent, object verification, metadata and delete controls. | galleryLinks, photos; R2 objects            |
| expenses       | Expense records, categories, paid/pending arithmetic and totals.             | expenses                                    |
| vendors        | Venue-location search proxy and provider normalization.                      | Optional short-lived cache only             |
| audit          | Role changes, gallery deletions, expense edits and destructive actions.      | auditEvents                                 |

### 4.1 Suggested repository layout

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th>src/<br />
app/ # Pages and route handlers<br />
(public)/ # Landing, invitation, RSVP, gallery, livestream<br />
(management)/ # Login-protected dashboard and management pages<br />
api/ # HTTP handlers, webhooks, cron/worker endpoints<br />
modules/<br />
auth/ guests/ events/ rsvp/ gallery/ expenses/ vendors/ notifications/<br />
lib/<br />
db/ # MongoDB connection and index setup<br />
auth/ # Sessions, password hashing, permissions<br />
storage/ # R2 client and presigned URLs<br />
email/ # Resend adapter and templates<br />
validation/ # Shared input schemas<br />
jobs/ # Dispatch, reminders, retries, cleanup<br />
tests/ # Unit, integration, permissions, load tests</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

The exact directory layout is a convention rather than a runtime requirement. The architectural requirement is that routes stay thin: validate input, authenticate/authorize, call a domain service, and map the result to an HTTP response.

## 5. Data Model and MongoDB Design

Use separate collections for entities that grow independently or are queried by themselves. Use references for relationships such as guest-to-event invitations and photo-to-event membership; these are many-to-many or large one-to-many relationships. MongoDB guidance recommends choosing embed-versus-reference according to update patterns and query requirements \[R5, R6\].

| **Collection**   | **Purpose / key fields**                                                                                                          | **Important rules**                                                                                                     |
|------------------|-----------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| weddings         | name, slug, couple names, date, venue, venueAddress, venueCoordinates, YouTube URL, lifecycleState, archivedAt                    | One record per couple; public slug is a locator, never authorization. Every domain record carries weddingId.            |
| users            | name, normalizedEmail, passwordHash, emailVerifiedAt, status, createdAt                                                           | Unique index on normalizedEmail for management accounts.                                                                |
| memberships      | weddingId, userId, role (ADMIN/MANAGER), status, invitedBy, createdAt                                                             | Unique {weddingId, userId}; creator becomes first Admin; partner is invited as the other Admin; role changes Admin-only. |
| membershipInvitations | weddingId, normalizedEmail, role, tokenHash, invitedByUserId, expiresAt, acceptedAt, revokedAt                            | Token hash only, scoped to one wedding, single-use; accepting account email must match.                               |
| events           | weddingId, name, startAt, venue fields, description, status                                                                       | Indexes on {weddingId, startAt} and status.                                                                             |
| guests           | weddingId, name, email, normalizedEmail, contact metadata, createdBy, status                                                      | Guest email required. Duplicate matching should be case-insensitive and whitespace-normalized.                          |
| eventInvitations | weddingId, guestId, eventId, sentAt, deliveryState, rsvpStatus, respondedAt, party-size fields                                    | Unique {weddingId, guestId, eventId}; one RSVP state per invited guest per event.                                       |
| invitationTokens | guestId, tokenHash, createdAt, expiresAt, revokedAt                                                                               | Store token hash only; token is random, unguessable and revocable.                                                      |
| galleryLinks     | weddingId, eventId or all-events scope, tokenHash, allowedActions, expiresAt/revokedAt                                            | Token grants only view/upload. A separate main-gallery link may span all event albums.                                  |
| photos           | weddingId, eventId, objectKey, contentType, sizeBytes, dimensions, createdAt, status                                              | No public object URL stored as authority. Status becomes visible when upload is verified and metadata is committed.     |
| expenses         | weddingId, category, description, vendorName, expenseDate, totalPayable, amountPaid, notes, createdBy, updatedAt                  | Pending = totalPayable - amountPaid; require non-negative currency values and amountPaid \<= totalPayable in V1.        |
| emailJobs        | jobType, recipient, guestId, eventIds, templateData/reference, status, attempts, nextAttemptAt, idempotencyKey, providerMessageId | Durable queue/outbox; use atomic claim/lease and unique idempotency key.                                                |
| emailEvents      | providerEventId, messageId, eventType, occurredAt, receivedAt                                                                     | Deduplicate webhook events; store enough to debug delivery and bounce state.                                            |
| auditEvents      | actorUserId, action, targetType, targetId, timestamp, safe metadata                                                               | Audit role changes, photo deletion, expense edits and archive/delete operations.                                        |

### 5.1 Index plan

| **Collection**   | **Proposed index**                            | **Reason**                                                                                 |
|------------------|-----------------------------------------------|--------------------------------------------------------------------------------------------|
| users            | {normalizedEmail: 1} unique                   | Fast login and duplicate management-account prevention.                                    |
| memberships      | {weddingId: 1, userId: 1} unique              | One membership per user per wedding.                                                       |
| events           | {weddingId: 1, startAt: 1}                    | Upcoming function dashboard.                                                               |
| guests           | {weddingId: 1, normalizedEmail: 1}            | Duplicate detection and email lookup; unique enforcement depends on shared-email decision. |
| eventInvitations | {weddingId: 1, guestId: 1, eventId: 1} unique | Prevent duplicate invitations for the same guest-event pair.                               |
| eventInvitations | {weddingId: 1, eventId: 1, rsvpStatus: 1}     | Event attendance dashboard and counts.                                                     |
| photos           | {weddingId: 1, eventId: 1, createdAt: -1}     | Gallery pagination and event-based browsing.                                               |
| galleryLinks     | {tokenHash: 1} unique                         | Fast lookup of QR/link access token.                                                       |
| emailJobs        | {status: 1, nextAttemptAt: 1}                 | Pick queued/retryable messages efficiently.                                                |
| expenses         | {weddingId: 1, expenseDate: -1}               | Expense list and chronological summaries.                                                  |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Schema and consistency note</strong></p>
<p>Use MongoDB unique indexes and schema validation for invariants that can be enforced at the database layer, not only in UI code [R4]. RSVP and companion limits still need server-side validation because they involve rules across related documents.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 5.2 Attendance calculation

For each event, confirmed attendance is derived from event invitations whose RSVP is ATTENDING. Each record contributes the primary guest plus the confirmed number of companions for that event. Use an indexed aggregation or a carefully maintained counter only if measurements show aggregation is too slow. A single source of truth is preferred until load testing indicates otherwise.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Companion limit - rule to implement and verify</strong></p>
<p>Recommended model: each primary guest sets a wedding-wide party size between 1 and 5 (including the primary guest); each event RSVP can confirm an attending count no greater than that party size. Companion names are not collected. This makes the numeric limit enforceable, but it cannot establish the identity of unnamed companions across functions.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## 6. API Boundaries

The exact route names may change, but APIs should follow stable resource boundaries. Every administrative endpoint checks the authenticated membership and role. Guest-facing endpoints validate opaque invitation/gallery tokens and do not return unrelated guest data.

| **Area**            | **Example routes**                                                                                         | **Access**                                                                                 |
|---------------------|------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| Auth                | POST /api/auth/login; POST /api/auth/logout; POST /api/auth/forgot-password; POST /api/auth/reset-password | Public login/reset entry points; throttle and validate.                                    |
| Manager membership  | GET/POST /api/admin/managers; DELETE /api/admin/managers/{id}                                              | ADMIN only. POST may invite or elevate an eligible verified account.                       |
| Wedding / events    | GET/PATCH /api/wedding; GET/POST /api/events; PATCH/DELETE /api/events/{id}                                | ADMIN or MANAGER.                                                                          |
| Guests              | GET/POST /api/guests; PATCH/DELETE /api/guests/{id}; POST /api/invitations/batches                         | ADMIN or MANAGER. Batch endpoint creates durable email jobs.                               |
| Guest invite + RSVP | GET /api/invites/{token}; PUT /api/invites/{token}/events/{eventId}/rsvp                                   | Public capability link; token grants access only to that guest and assigned event records. |
| Gallery browsing    | GET /api/gallery/{galleryToken}/albums; GET /api/gallery/{galleryToken}/photos                             | Public capability link; only photos inside that link scope.                                |
| Upload lifecycle    | POST /api/gallery/{token}/upload-intents; POST /api/gallery/{token}/uploads/{uploadId}/complete            | Public capability link plus rate limits. Server issues a short-lived, per-object PUT URL.  |
| Photo deletion      | DELETE /api/photos/{photoId}                                                                               | ADMIN or MANAGER only; server deletes from R2 and reconciles metadata.                     |
| Expenses            | GET/POST /api/expenses; PATCH/DELETE /api/expenses/{id}                                                    | ADMIN or MANAGER.                                                                          |
| Vendor discovery    | GET /api/vendors/search?category=...&lat=...&lng=...                                                       | Public or management-accessible as product chooses; provider API key stays server-side.    |
| Email webhook       | POST /api/webhooks/email-provider                                                                          | Provider-signed webhook; signature verification and idempotent handling required.          |
| Scheduled jobs      | POST /api/internal/jobs/reminders; POST /api/internal/jobs/dispatch                                        | Internal only; secret-protected, idempotent and safe to invoke more than once.             |

### 6.1 API conventions

Validate all request bodies and parameters; use consistent HTTP status codes; paginate guest, event, photo, expense and job lists; make retry-sensitive writes idempotent; and never expose raw database documents, password hashes, token hashes, privileged object keys or provider secrets.

## 7. Core Workflows

### 7.1 Admin / Manager login

> **1.** User submits email and password over HTTPS.
>
> **2.** Server normalizes the email, verifies the password hash and checks that the account is active and has a membership in the wedding.
>
> **3.** Server creates a secure session cookie with HttpOnly, Secure and appropriate SameSite settings.
>
> **4.** Dashboard requests resolve the current role from the server-side membership; Admin-only actions check role at the service boundary.
>
> **5.** Logout, password reset, account suspension or Manager removal invalidates or expires applicable sessions.

### 7.2 Batch invitations and RSVP

> **1.** Admin/Manager selects guests and assigned events; the server validates that each guest-event pair does not already exist.
>
> **2.** Application writes one event-invitation record per guest/event and creates email-job records before contacting the email provider.
>
> **3.** A background worker claims jobs in bounded batches and sends personalized messages. Resend currently documents a batch API that accepts up to 100 email items per request; treat that as a provider limit, not an application-level batch size \[R7\].
>
> **4.** Provider responses and webhooks update per-message delivery state. Failed messages are retried with backoff; hard-bounced addresses are flagged to prevent repeated sends.
>
> **5.** Guest opens the personal tokenized link, sees only assigned functions, submits each RSVP separately, and may update responses later.
>
> **6.** Server enforces party-size limits and returns refreshed event attendance totals.

### 7.3 Reminder workflow

> **1.** A scheduled job queries event invitations with pending RSVP and events approaching their configured reminder window.
>
> **2.** It creates reminder jobs only when a deduplication key (guest + event + reminder type + scheduled window) does not already exist.
>
> **3.** The background worker delivers messages, records provider IDs and retries transient errors.
>
> **4.** Hard bounces or provider complaints should suppress future reminders until an Admin corrects the address or otherwise resolves the issue.

### 7.4 Guest photo upload

<img src="assets/system-design/media/image2.png" style="width:5.5in;height:5.86944in" />

*Figure 2. Direct-to-R2 upload flow. The guest receives no storage credentials and no DELETE capability.*

> **1.** Guest scans a function-specific QR code. The gallery page resolves an opaque, random link token to the permitted event scope.
>
> **2.** Guest selects an allowed image. The browser asks the Next.js API for an upload intent, including expected content type and size.
>
> **3.** Server validates token, scope, rate limits, allowed type, maximum size and a random object key; it returns a short-lived R2 presigned PUT URL. R2 supports presigned GET/PUT/HEAD/DELETE; URLs are bearer tokens, so the app must only issue the operation and object scope the user needs \[R9\].
>
> **4.** Browser uploads directly to the private R2 bucket. This avoids sending file bytes through the Vercel function \[R3\].
>
> **5.** Browser calls the completion endpoint. Server verifies the object exists and matches expected properties, then stores photo metadata in MongoDB.
>
> **6.** Gallery query returns metadata and short-lived GET URLs scoped to listed photos. Photos appear immediately once metadata is committed.
>
> **7.** For deletion, an authenticated Admin/Manager route checks role, deletes the R2 object server-side and updates metadata/audit state. The guest never receives a DELETE URL.

### 7.5 Expense updates

Admin/Manager creates or edits an expense. Server validates totalPayable and amountPaid as non-negative currency values and derives pending = totalPayable - amountPaid. In V1, store cumulative paid total only; do not create individual payment transactions. Use decimal-safe currency handling (for example, integer minor units such as paise) rather than floating-point arithmetic.

### 7.6 Vendor discovery and livestream

Vendor search uses stored venue coordinates and calls the chosen places provider from the server. Normalize provider results into a small response DTO and avoid persisting vendor data unless needed for short-lived caching and permitted by provider terms. The livestream module stores the unlisted YouTube URL and renders an external player/link for the main ceremony; it does not ingest or proxy video.

## 8. Authentication, Security and Privacy

### 8.1 Management authentication

- Email/password login with a modern password hash (Argon2id preferred where supported, or a well-configured bcrypt implementation). Never store or log plain passwords.
- Session cookies: HttpOnly, Secure in production, SameSite Lax or stricter where practical, scoped to the application domain, with rotation/expiry and server-side revocation strategy.
- Rate-limit login, password reset, manager invitation, public RSVP and gallery token/upload routes using a shared rate-limit mechanism suitable for serverless deployments.
- Use CSRF protection or strict same-origin/origin checks for cookie-authenticated state-changing operations.
- Protect every Admin/Manager endpoint on the server. UI-level access controls are not sufficient.

### 8.2 Guest invitation links

- Generate at least 128 bits of cryptographically random entropy; do not use sequential IDs, guest emails or event IDs as tokens.
- Store a token hash, not the raw token, and scope it to a guest, permitted events and the allowed action set.
- Support revocation/replacement and sensible expiry policy. When an invitation link is reissued, the previous token should stop working.
- Avoid placing email address, guest name or other personal information in URL query values. Use no third-party trackers on tokenized pages, and set a restrictive Referrer-Policy.
- RSVP writes must verify that the token grants access to the guest/event pair. Guests can never enumerate other guests or guest list IDs.

### 8.3 Gallery links and storage

- Treat gallery links as shareable bearer capabilities: anyone who receives a link may view/upload within its scope. Tell the wedding team this is link-based access, not identity verification.
- Keep the R2 bucket private. Do not enable a public bucket for the private shared gallery by default.
- Issue presigned PUT URLs for one server-generated object key and short duration; never issue DELETE URLs to guests. Issue GET URLs only for objects returned by a valid gallery scope.
- Allow only image types supported by V1; set a per-file maximum (proposed initial cap: 15 MB), per-link/IP rate limits, upload quotas and total storage alerting. Verify file signature/magic bytes rather than relying only on browser MIME type.
- Use random object keys; do not include guest email or names in key paths. Prevent overwrites by generating a unique key per upload.
- Log photo delete operations and administrative role changes. Do not log raw bearer tokens or signed URLs.

### 8.4 Other controls

- Store all credentials and API keys in Vercel environment variables or the chosen provider secret store. Never commit them or expose them with a NEXT_PUBLIC\_ prefix. Vercel documents server-side environment variables for runtime/build use \[R10\].
- Validate and sanitize user-supplied text; escape content in email templates; do not accept remote URLs as upload destinations.
- Verify webhook signatures and deduplicate webhook event IDs before changing delivery state.
- Use HTTPS everywhere, least-privilege database and R2 credentials, separate development/staging/production secrets and dependency updates.
- Define privacy/retention language for guest contact data and shared photographs; only retain data needed for the product.

## 9. Email Delivery, Reminders and Background Jobs

### 9.1 Email provider

Resend is the proposed transactional email provider for V1, but the application should hide provider specifics behind an EmailProvider interface. Resend documents a batch endpoint for up to 100 email messages per API call, an idempotency key for preventing duplicate sends on retried requests, and delivery webhooks \[R7\]. Provider limits and plan terms must be checked at implementation time.

### 9.2 Invitation delivery design

| **State**            | **Meaning**                                                                                    |
|----------------------|------------------------------------------------------------------------------------------------|
| QUEUED               | Message persisted and awaiting processing.                                                     |
| PROCESSING           | Worker has claimed the message/job lease.                                                      |
| ACCEPTED / SENT      | Provider accepted it and returned a message ID; this is not a guarantee the recipient read it. |
| DELIVERED            | Provider webhook reports delivery.                                                             |
| BOUNCED / COMPLAINED | Provider reports a bounce/complaint; suppress or flag for correction.                          |
| RETRY_WAIT           | Transient error; retry after backoff.                                                          |
| FAILED               | Terminal error or retry limit reached; show it to management.                                  |

A successful API response should not be presented as “guest has received/read the invitation.” Keep the invitation delivery status separate from RSVP status. A delivery webhook is the source of truth for delivery events when the provider supplies one.

### 9.3 Durable email outbox and job processing

- Persist an email job before external delivery so the application can recover after a timeout or deployment.
- Claim work atomically with a lease/lock; do not let concurrent workers process the same job simultaneously.
- Group compatible messages into provider batches (maximum 100 items for the proposed Resend API). Use a request idempotency key, plus per-message application idempotency records.
- Retry transient 429 and 5xx errors with exponential backoff and jitter; do not endlessly retry permanent address failures.
- Use webhooks to update delivery and bounce state; verify their signature and handle retries/duplicates safely.
- Admin UI should show counts such as queued, sent/accepted, delivered, bounced and failed. Offer a safe retry action for terminal failures.

### 9.4 Reminder scheduling

A scheduled reminder scan creates durable jobs; email sending itself is processed by the durable worker. Do not perform all reminder generation or a 5,000-recipient batch inside one long-running interactive request. Vercel Cron invokes deployed functions; its schedule granularity depends on the plan, with Hobby limited to once-per-day execution and Pro supporting per-minute scheduling as documented at the time of writing \[R2\].

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Plan dependency</strong></p>
<p>Before launch, choose a Vercel plan and job runner that support the desired invitation throughput and reminder timing. If a lower-frequency cron is used, design the reminder scan to be idempotent and accept its timing window, or use a managed workflow/queue service.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## 10. Deployment and Environments

### 10.1 Environments

| **Environment**   | **Purpose**                                                | **Rules**                                                                                                      |
|-------------------|------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| Local development | Feature work, mock/stub integrations, local test data.     | Use non-production credentials and synthetic guest data.                                                       |
| Preview / staging | Test deployment of branch/PR changes and end-to-end flows. | Separate database/bucket/email domain where practical; prevent accidental real invitations.                    |
| Production        | Actual wedding workspace.                                  | Production secrets only; verified sending domain; private R2 bucket; backups enabled; restrictive team access. |

### 10.2 Deployment flow

> **1.** Source code is stored in version control. Pull requests run lint, type checks, unit tests and build checks.
>
> **2.** Preview deployments use staging configuration. Real email sending is disabled or redirected to a safe test mailbox until approved.
>
> **3.** Production deployment runs database index/schema initialization as a controlled migration step; do not run destructive index changes implicitly on every request.
>
> **4.** Deployments remain stateless. Do not depend on local filesystem persistence, in-memory queues or in-memory sessions across function invocations.
>
> **5.** Use Vercel environment variables for secrets and distinct development/preview/production values. Re-deploy after changing variables where required by the platform.

### 10.3 Network and data paths

- Browser to Vercel: HTTPS application pages and API calls.
- Vercel server to MongoDB Atlas: TLS database connection, restricted database user, IP/network access configured for the chosen Vercel deployment pattern.
- Browser to R2: direct HTTPS upload/download only through short-lived presigned URLs issued by the server.
- Vercel server to Resend/vendor provider: HTTPS with server-only API credentials.
- Provider webhooks to Vercel: public HTTPS endpoint with signature validation, replay/duplicate handling and narrow accepted event types.

## 11. Reliability, Observability, Backups and Retention

### 11.1 Failure handling

| **Failure**                           | **Expected behavior**                                                                                                                              |
|---------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|
| Email provider unavailable            | Keep jobs queued; retry transient errors with backoff; expose failed status to Admin/Manager.                                                      |
| Email webhook delayed/replayed        | Process idempotently; delivery state may lag but invitation and RSVP data remains intact.                                                          |
| R2 upload interrupted                 | Client can retry using a valid/unexpired upload URL or request a new intent; do not create a visible photo until completion verification succeeds. |
| Upload succeeds but Mongo write fails | Keep upload intent state; allow safe reconciliation or cleanup of orphan R2 objects. Do not silently lose metadata.                                |
| Duplicate RSVP request                | Use idempotent update semantics; one current RSVP record per guest/event pair.                                                                     |
| MongoDB unavailable                   | Return a clear retryable error; never claim RSVP/expense update succeeded unless it was persisted.                                                 |
| Vendor provider fails                 | Show a recoverable error and keep wedding management pages functioning; vendor discovery is non-critical to RSVP/gallery.                          |
| Accidental Admin/Manager removal      | Audit event and recovery path; do not allow Manager to demote Admin. Keep documented bootstrap/recovery for Admins.                                |

### 11.2 Logging and metrics

- Structured server logs should include request ID, route/action, outcome, duration and safe entity IDs; never log passwords, raw tokens, signed URLs or full sensitive payloads.
- Track API error rates/latency, MongoDB query latency, email queue age/depth, delivery/bounce rates, RSVP update failures, R2 upload failure rate, storage volume and photo deletion actions.
- Alert on repeated email failures, growing queue backlog, unusual gallery traffic, storage threshold, database connectivity issues and failed scheduled jobs.
- Maintain an audit trail for Admin changes, Manager grants/revocations, gallery deletions, expense edits and archive/delete operations.

### 11.3 Backup and recovery

- Enable MongoDB Atlas backup/PITR capabilities appropriate to the selected cluster tier and budget; confirm restore procedures before production.
- Keep R2 objects in a private bucket and establish a way to inventory objects against photo metadata. Consider versioning or a recoverable delete workflow if the family wants protection from accidental Admin/Manager deletions.
- Document a recovery point objective (RPO) and recovery time objective (RTO) before launch. Proposed initial target: no more than 24 hours of data loss and restoration within one business day; tighter targets require matching plan capabilities and testing.
- Perform a test restore using staging data, and verify both database records and a sample of stored photographs.

### 11.4 Archive and delete lifecycle

Admins control the wedding lifecycle. Archive should disable new administrative changes if desired while preserving read access according to a chosen policy. Permanent deletion must be a separate, high-friction operation: confirm intent, revoke gallery/invitation tokens, stop scheduled jobs, delete or retain data according to policy, and record an audit event. Exact retention duration and whether an archived gallery remains link-accessible are open product decisions.

## 12. Capacity Assumptions and Verification Plan

The following values are engineering planning assumptions, not user-facing hard limits. They should be revisited after observing expected guest behavior and provider capabilities.

| **Dimension**               | **Planning assumption**  | **Why it matters**                                                                          |
|-----------------------------|--------------------------|---------------------------------------------------------------------------------------------|
| Primary guests              | Up to 5,000              | Batch email sending, indexing, paginated management screens and query plans.                |
| Concurrent gallery visitors | 100                      | Read concurrency, image delivery, short-lived URL generation and CDN/cache strategy.        |
| Concurrent uploads          | 25                       | Upload-intent throttling, R2 CORS and client retries; the browser uploads directly to R2.   |
| Photo count                 | 15,000                   | Pagination, thumbnail generation and object inventory.                                      |
| Average original image      | 5 MB planning assumption | Approximately 75 GB of original image data for 15,000 photos, before thumbnails and growth. |
| Suggested per-image cap     | 15 MB initial proposal   | Limits abuse and extreme upload sizes; allow adjustment after testing.                      |

### 12.1 Performance goals to validate

- Management lists use server-side pagination and should not request the entire guest or photo collection.
- Under the target load, normal RSVP and dashboard API requests should aim for p95 latency at or below 1 second, excluding external provider latency; validate with load tests rather than treating this as a guarantee.
- Gallery first view loads a limited page of photo metadata and thumbnails; full-resolution files load only when opened or downloaded.
- 25 simultaneous photo uploads should complete without routing the file body through a Vercel function. Test on representative mobile networks and image sizes.
- A 5,000-recipient invitation batch should queue promptly, then drain with controlled provider concurrency and retry behavior. Measure time-to-acceptance and delivery, not just API response time.

### 12.2 Required tests

| **Test category** | **Test cases**                                                                                                                                |
|-------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| Authorization     | Manager attempts to add/remove Manager; guest attempts to access dashboard; Admin/Manager role changes; revoked session.                      |
| Guest data        | Duplicate normalized email warning; repeated guest/event assignment; event removed after invitation; RSVP token revoked.                      |
| Companion cap     | Boundary tests for 1-5 attendees; attempts to exceed 5; RSVP edit race; decline/attend transition.                                            |
| Email jobs        | 5,000 recipients queue; provider timeout; 429/5xx; webhook replay; duplicate dispatch; hard bounce; retry ceiling.                            |
| Photo security    | Invalid token, wrong event scope, expired PUT URL, oversized/non-image upload, attempted overwrite, attempted guest deletion, orphan cleanup. |
| Load              | Concurrent gallery reads, 25 parallel uploads, event attendance aggregation, pagination at 5,000 guests and 15,000 photos.                    |
| Recovery          | Restore MongoDB to staging, reconcile metadata/object inventory, recover job queue and verify Admin bootstrap procedure.                      |

## 13. Risks, Assumptions and Open Decisions

| **Item**                                | **Status**                 | **Architecture treatment / next decision**                                                                                                                                    |
|-----------------------------------------|----------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Vercel plan and scheduled-job frequency | Open                       | Choose a plan compatible with reminder requirements; Vercel Cron scheduling granularity varies by plan \[R2\].                                                                |
| Durable job runner                      | Open                       | Recommended: durable background runner for invitations/retries; MongoDB outbox remains source of truth. Select provider after cost/operational review.                        |
| Email service                           | Proposed: Resend           | Confirm sending domain, quota/rate limits, plan and sender authentication before production.                                                                                  |
| Places API provider                     | Open                       | Compare vendor coverage, categories, India/Lucknow or wedding-venue coverage, pricing and usage terms.                                                                        |
| Manager onboarding                      | Recommended assumption     | Admin invites a person by email; account activates by email/password; only Admin grants Manager membership.                                                                   |
| Shared email address                    | Open                       | Duplicate matching is agreed. Decide whether one email can represent multiple primary guest records. Until decided, warn on duplicate email and avoid destructive auto-merge. |
| Companion identity                      | Known limitation           | Only counts are captured. The system can enforce a party-size number, but cannot reconcile the identity of unnamed companions across events.                                  |
| Photo derivatives                       | Open implementation detail | Choose where thumbnails are generated and stored; keep original uploads immutable and avoid loading full originals in the gallery grid.                                       |
| Gallery link lifecycle                  | Open                       | Define link expiry/revocation and whether event QR links remain active after archive.                                                                                         |
| Photo retention / archive               | Open                       | Admins control archive/delete; define exact retention, export and permanent deletion behavior.                                                                                |
| MongoDB tier / backups                  | Open                       | Choose cluster tier, region, network access and backup/PITR level based on budget and measured load.                                                                          |
| Photo upload size/type                  | Proposed defaults          | Start at 15 MB, photo MIME + file-signature validation; confirm HEIC support and thumbnail implementation.                                                                    |

### 13.1 Main risks and mitigations

- Shared-link access can be forwarded. Mitigation: clearly communicate link access, allow Admins to revoke and rotate links, scope per-event codes, apply rate limits and monitor abuse.
- Email delivery is not guaranteed. Mitigation: authenticated sending domain, delivery webhooks, bounced-address flags, retry queue and resend actions.
- Serverless functions are not durable background workers. Mitigation: persist jobs and use a durable runner; do not rely on in-memory timers or a request staying alive.
- 5,000 guests and large galleries are more than a toy demo. Mitigation: query/index review, pagination, storage budgets, load testing and backups before the wedding.
- A mistaken delete can remove important memories. Mitigation: confirmation dialogs, audit history, and optionally a recoverable retention period before physical object purge.

## 14. Implementation Sequence

| **Phase**                        | **Deliverables**                                                                                                          | **Exit checks**                                                                                          |
|----------------------------------|---------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|
| 1\. Foundation                   | Next.js/Vercel project, MongoDB cluster connection, environment separation, auth, role middleware, first Admin bootstrap. | Admin/Manager sessions work; Manager cannot access Admin-only role operations; secrets stay server-side. |
| 2\. Wedding core                 | Wedding settings, events, guest records, event assignments and duplicate warnings.                                        | Event and guest CRUD; indexes installed; lists paginated.                                                |
| 3\. Invitations + RSVP           | Guest-specific links, email provider adapter, outbox/jobs, batch invitation UI, RSVP pages and reminder scheduling.       | Per-event RSVP works; repeated sends/RSVP writes are idempotent; provider errors are visible.            |
| 4\. Gallery                      | Private R2 bucket, scoped QR tokens, presigned upload and read URLs, photo metadata, delete authorization.                | Guests can view/upload only by link and cannot delete; files appear after verified metadata commit.      |
| 5\. Expenses + vendors + YouTube | Expense CRUD and summaries, vendor search proxy, livestream settings/display.                                             | Payment arithmetic, venue-centered search and external stream link tested.                               |
| 6\. Production hardening         | Audit logs, retries, alerts, backups, archive/delete flows, security tests and load tests.                                | Run restore drill; validate 5,000-guest batch and photo burst assumptions; production sign-off.          |

## Appendix A. Key Design Decisions

| **Decision**                        | **Rationale**                                                                                                      | **Trade-off**                                                                                        |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------|
| Modular monolith, not microservices | Keeps multi-workspace product development and deployment simple for a small V1 team.                                | Tenant isolation must be enforced consistently; later split only if real scaling/team constraints appear. |
| Next.js full stack on Vercel        | Keep UI and API in one deployable codebase; Route Handlers provide the HTTP boundary \[R1\].                       | Long-running tasks should be delegated to a job runner rather than handled inline.                   |
| MongoDB referenced entities         | Guests, events, invitations, photos and jobs are queried/updated independently and can grow separately \[R5, R6\]. | Requires deliberate indexes and explicit consistency rules.                                          |
| Private R2 + signed URLs            | Direct uploads avoid pushing large files through app functions while preserving scoped permissions \[R3\].         | Signed URLs are bearer tokens and must expire quickly and be limited to one operation/object \[R9\]. |
| Guest links instead of accounts     | Reduces friction for older guests and mobile RSVP.                                                                 | Links can be forwarded; use high entropy, revocation and scoped access.                              |
| Durable outbox for emails           | Avoids duplicate or lost email sends during retries and deployments.                                               | Needs a worker/queue and provider-specific retry logic.                                              |
| Aggregate paid amount in V1         | Matches the simple “paid / pending” feature.                                                                       | Does not retain a per-payment audit trail; could be added later if required.                         |

## Appendix B. Official Technical References

These references support the proposed integration patterns. Provider quotas, plan limits and APIs can change; re-check them immediately before implementation and launch. Accessed 16 October 2026.

**\[R1\] Next.js documentation - Route Handlers**

> [<u>https://nextjs.org/docs/app/getting-started/route-handlers</u>](https://nextjs.org/docs/app/getting-started/route-handlers)
>
> HTTP API boundary inside the Next.js App Router.

**\[R2\] Vercel documentation - Cron Jobs usage and pricing**

> [<u>https://vercel.com/docs/cron-jobs/usage-and-pricing</u>](https://vercel.com/docs/cron-jobs/usage-and-pricing)
>
> Cron schedule limits and plan-dependent frequency.

**\[R3\] Cloudflare R2 reference architecture - Storing user generated content**

> [<u>https://developers.cloudflare.com/reference-architecture/diagrams/storage/storing-user-generated-content/</u>](https://developers.cloudflare.com/reference-architecture/diagrams/storage/storing-user-generated-content/)
>
> Direct-to-object-storage upload pattern with signed URLs.

**\[R4\] MongoDB documentation - Unique indexes and schema validation**

> [<u>https://www.mongodb.com/docs/manual/tutorial/unique-indexes-schema-validation/</u>](https://www.mongodb.com/docs/manual/tutorial/unique-indexes-schema-validation/)
>
> Database-level uniqueness and schema constraints.

**\[R5\] MongoDB documentation - Enforce data consistency with embedding**

> [<u>https://www.mongodb.com/docs/manual/data-modeling/enforce-consistency/embed-data/</u>](https://www.mongodb.com/docs/manual/data-modeling/enforce-consistency/embed-data/)
>
> Embedding/reference modeling trade-offs.

**\[R6\] MongoDB documentation - Reference data in your schema**

> [<u>https://www.mongodb.com/docs/manual/data-modeling/referencing/</u>](https://www.mongodb.com/docs/manual/data-modeling/referencing/)
>
> Use references for relationships and independently queried records.

**\[R7\] Resend documentation - Send Batch Emails**

> [<u>https://resend.com/docs/api-reference/emails/send-batch-emails</u>](https://resend.com/docs/api-reference/emails/send-batch-emails)
>
> Batch send API, request idempotency and batch limits.

**\[R8\] Resend documentation - Webhooks**

> [<u>https://resend.com/docs/webhooks/introduction</u>](https://resend.com/docs/webhooks/introduction)
>
> Email delivery/bounce events and webhook verification.

**\[R9\] Cloudflare R2 documentation - Presigned URLs**

> [<u>https://developers.cloudflare.com/r2/api/s3/presigned-urls/</u>](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
>
> Supported signed operations and security treatment of URLs as bearer tokens.

**\[R10\] Vercel documentation - Environment variables**

> [<u>https://vercel.com/docs/environment-variables</u>](https://vercel.com/docs/environment-variables)
>
> Runtime environment configuration and secrets management.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Architecture status</strong></p>
<p>This document describes the current proposed architecture for V1. Confirm the remaining open decisions (particularly job runner, Vercel plan, vendor API, same-email guest handling, companion-count semantics and archive retention) before implementation is treated as final.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>
