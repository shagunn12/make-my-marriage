# Make My Marriage — API Design

REST API contracts for the multi-wedding planning platform

| **Document version**         | 1.0                                    |
|------------------------------|----------------------------------------|
| **Status**                   | Draft for implementation review        |
| **Date**                     | 20 October 2026                        |
| **Application architecture** | Modular monolith                       |
| **Application stack**        | Next.js on Node.js                     |
| **Hosting / data / media**   | Vercel / MongoDB Atlas / Tigris |
| **Primary audience**         | Frontend, backend and QA contributors  |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Purpose</strong></p>
<p>Define the application API surface, access rules, request/response contracts and operational behaviors. This document complements the Product Requirements Document, System Design Architecture and Database Design documents.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## Executive Summary

Make My Marriage serves many couples, each with a private wedding workspace. The bride and groom are Admins within their workspace; invited helpers are Managers; guests use scoped links. This document defines versioned REST endpoints implemented inside the Next.js modular monolith. MongoDB Atlas stores authoritative records; Tigris stores photo files; a transactional email provider sends invitations and reminders; YouTube hosts the main wedding livestream; and an external places/search provider powers the separate vendor-discovery page.

- Management authentication uses email and password. Guests do not create accounts; they access their assigned invitation or the shared gallery through scoped links.
- Guest email is mandatory for invitations and reminders. Each primary guest has one record and can be assigned to multiple events. RSVP is recorded separately for every invited event.
- The guest-wide party limit is one primary guest plus at most four additional attendees across the wedding. Additional people are not named; event-level attendance counts are stored separately.
- Gallery links grant view/upload access. Guests cannot delete photos; only authenticated Admins and Managers can delete them.
- Admin-only routes control Manager membership and wedding lifecycle actions. Managers cannot grant or remove management access.

### Document Map

| **Section** | **Contents**                                                         |
|-------------|----------------------------------------------------------------------|
| 1–4         | Scope, conventions, security identity model and role permissions     |
| 5–11        | Endpoint catalogue by domain                                         |
| 12–15       | Request/response examples, rules, errors, concurrency and email jobs |
| 16–18       | Security, testing, open assumptions and release checklist            |

## 1. Scope and API Design Principles

### 1.1 In scope

- Management authentication and account activation/verification.
- Wedding settings, event management, guest list and event assignments.
- Email invitation batches, manual/automatic reminders and delivery tracking.
- Guest link exchange, event-specific RSVP and wedding-wide party-size constraint.
- Event gallery links, direct-to-Tigris photo uploads, gallery listing and Admin/Manager deletion.
- Actual expense and pending amount tracking.
- Vendor discovery by wedding venue location, plus YouTube livestream link configuration.
- Admin-only Manager membership management, audit history and archive/delete lifecycle.

### 1.2 Out of scope

- Guest registration or guest accounts.
- WhatsApp messaging, online vendor bookings/payments, saved vendors or vendor dashboards.
- Built-in livestreaming, video uploads, photo approval or guest photo deletion.
- Budget planning, multi-payment ledger/history, companion names or separate attendance limits per event.

### 1.3 Design principles

| **Principle**                    | **API implication**                                                                                                  |
|----------------------------------|----------------------------------------------------------------------------------------------------------------------|
| Server-authoritative permissions | Every private route authenticates and authorizes on the server; hiding a UI control is not a permission check.       |
| Small, explicit contracts        | Validate request bodies and return only fields that the caller is permitted to see.                                  |
| Retry-safe operations            | Use idempotency keys for batch email creation and deterministic upserts for RSVP submissions.                        |
| Direct media transfer            | Issue scoped Tigris upload URLs; photo bytes do not pass through ordinary API handlers.                                  |
| Durable background work          | Represent each recipient email as a persisted job; do not send thousands of messages in one synchronous web request. |
| Workspace isolation             | Keep \`weddingId\` on every wedding-owned record and enforce membership-based scope in every service query and mutation. |

## 2. API Structure and Conventions

### 2.1 Base path and implementation

> https://\<application-domain\>/api/v1

Route handlers are implemented in Next.js on Node.js. Domain/service modules hold business rules so route files remain thin. The API is REST-style JSON over HTTPS. External provider credentials and MongoDB/Tigris credentials remain server-side only.

<img src="assets/api/media/image1.png" title="API request path and system boundaries" style="width:6.65in;height:2.88167in" alt="Diagram of the API request path from browser users through Next.js route handlers and domain services to MongoDB Atlas, Tigris, and external services." />

*Figure 1. API request path and system boundaries.*

### 2.2 Naming, IDs and time

| **Item**        | **Convention**                                                                                                                                   |
|-----------------|--------------------------------------------------------------------------------------------------------------------------------------------------|
| Resource naming | Plural nouns: \`/events\`, \`/guests\`, \`/expenses\`; action endpoints are used only for explicit commands such as \`/invitations/send-batch\`. |
| Identifiers     | MongoDB ObjectIds serialized as 24-character hexadecimal strings; never trust an ID without checking wedding scope and permission.               |
| Timestamps      | ISO 8601 timestamps. Persist instants in UTC; include \`timeZone: "Asia/Kolkata"\` for wedding-local display.                                    |
| Email           | Trim and lowercase for matching; retain a suitable display form if needed. Never return private email addresses to other guests.                 |
| Currency        | INR amounts are integer paise in API/database fields; the UI formats rupees. Do not use floating-point arithmetic for money.                     |
| JSON            | Request and response bodies use \`application/json\` except binary upload bytes sent directly to Tigris.                                             |
| Versioning      | Breaking contract changes require a new path version (\`/api/v2\`) or an agreed migration strategy.                                              |

### 2.3 Standard success envelope

> {
>
> "data": { "id": "66f...", "name": "Haldi" },
>
> "meta": { "requestId": "req\_..." }
>
> }

Collection responses may include \`meta.nextCursor\` and \`meta.hasMore\`. An asynchronous operation returns HTTP 202 with a job or batch identifier. A successful DELETE with no response body returns HTTP 204.

### 2.4 Pagination, filtering and sorting

- Use cursor pagination for guests, photos, expenses, audit events and email jobs. Default page size: 25; maximum: 100 unless a route specifies a smaller limit.
- Stable sorting is required, usually by \`createdAt\` or event date plus \`\_id\` as a tie-breaker.
- Support only documented filters; do not accept MongoDB query fragments or arbitrary field names from clients.

### 2.5 Idempotency and request correlation

- Require \`Idempotency-Key\` on invitation/reminder batch creation and other non-repeatable commands. Keep a bounded retention window for idempotency records.
- Use an \`X-Request-Id\` generated by the server (or accept a validated trace ID) for logs and support diagnostics.
- Retries of an identical request with the same key must return the original result, not enqueue duplicate emails.

## 3. Identity, Sessions and Scoped Guest Access

### 3.1 Management accounts

> **1.** A user creates or activates an account with email and password; email verification is recommended before management access is granted.
>
> **2.** A signed-in user may create a wedding workspace through onboarding. The server grants the creator the first ADMIN membership for that new workspace; the request cannot choose a role or weddingId.
>
> **3.** The creator invites their partner as the other Admin. An Admin invites family helpers as Managers. Invitations are scoped to one wedding and a specific role.
>
> **4.** Management sessions use a server-validated cookie marked \`HttpOnly\`, \`Secure\` in production, and an appropriate \`SameSite\` policy. Rotate session IDs after login or privilege changes.
>
> **5.** Use CSRF protection for state-changing cookie-authenticated requests; rate-limit login, password reset and verification routes.

### 3.2 Guest invitation links

A personalized invitation token is a capability, not a user account. Store only a cryptographic hash of the token. Exchange it through \`POST /guest-access/exchange\`; on success, set a scoped guest session cookie and return only that guest’s assigned events. Unless the product explicitly chooses single-use links, the link should remain usable until its configured expiry or revocation so the guest can reopen the invitation on another device. The guest session cannot access management APIs or another guest’s data.

### 3.3 Gallery links

A QR code encodes an event-specific gallery URL with an opaque random token. Exchange that token through \`POST /gallery/access/exchange\` into a gallery-scoped session. The gallery capability grants VIEW and UPLOAD only. It never grants DELETE. A Manager/Admin session is separately required for deletion.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Token handling</strong></p>
<p>Do not log raw invitation/gallery tokens. Use `Referrer-Policy: no-referrer` on token landing pages, avoid third-party scripts before token exchange, expire exchange/session credentials, and support link revocation or rotation.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## 4. Authorization Matrix

| **Capability**                               | **Public**         | **Guest invitation session** | **Gallery session** | **Manager**       | **Admin**         |
|----------------------------------------------|--------------------|------------------------------|---------------------|-------------------|-------------------|
| View landing page / public wedding info      | Yes                | Yes                          | Yes                 | Yes               | Yes               |
| View own invitation and RSVP                 | No                 | Own guest only               | No                  | Via management UI | Via management UI |
| View private guest roster / emails           | No                 | No                           | No                  | Yes               | Yes               |
| Create/edit events and guest records         | No                 | No                           | No                  | Yes               | Yes               |
| Send invitations and reminders               | No                 | No                           | No                  | Yes               | Yes               |
| Upload/view gallery photos                   | No                 | No                           | Event gallery only  | Yes               | Yes               |
| Delete gallery photos                        | No                 | No                           | No                  | Yes               | Yes               |
| Create/edit/delete expenses                  | No                 | No                           | No                  | Yes               | Yes               |
| Search vendors / view public livestream link | Public fields only | Public fields only           | Public fields only  | Yes               | Yes               |
| Add/remove Manager memberships               | No                 | No                           | No                  | No                | Yes               |
| Archive/delete wedding workspace             | No                 | No                           | No                  | No                | Yes               |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Authorization rule</strong></p>
<p>Every management endpoint requires an authenticated membership for the current wedding. Admin-only endpoints additionally require the Admin role. Guest endpoints derive the guest identity and allowed event IDs from the scoped session; never accept a client-supplied guestId as proof of identity.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## 5. Endpoint Catalogue

All paths below are relative to \`/api/v1\`. “Management” means Admin or Manager. “Admin only” means the bride/groom Admin role. The endpoint catalogue is the intended V1 contract; exact schemas should be reflected in shared TypeScript types and request validators.

### 5.1 Public wedding and landing page

| **Method** | **Path**           | **Access** | **Purpose / behavior**                                                                              |
|------------|--------------------|------------|-----------------------------------------------------------------------------------------------------|
| GET        | /public/weddings/{slug}    | Public     | Return safe landing-page content for one wedding: couple names, theme, date, and venue display fields only. |
| GET        | /public/weddings/{slug}/livestream | Public     | Return that wedding's public livestream URL only when it is configured for display.                  |

### 5.2 Authentication and account lifecycle

| **Method** | **Path**                   | **Access**    | **Purpose / behavior**                                                           |
|------------|----------------------------|---------------|----------------------------------------------------------------------------------|
| POST       | /auth/register             | Public        | Create a user account; does not grant wedding access or any role.                |
| POST       | /auth/verify-email/request | Public        | Send or resend email-verification message with anti-enumeration response.        |
| POST       | /auth/verify-email/confirm | Public        | Verify email using a single-use token.                                           |
| POST       | /auth/login                | Public        | Validate email/password, rate-limit attempts, create management session.         |
| POST       | /auth/logout               | Authenticated | Revoke current session and clear cookie.                                         |
| GET        | /auth/me                   | Authenticated | Return current user and wedding membership role, if any.                         |
| POST       | /auth/password/forgot      | Public        | Future release only; self-service password recovery is out of V1 scope.           |
| POST       | /auth/password/reset       | Public        | Future release only; self-service password recovery is out of V1 scope.           |
| POST       | /auth/password/change      | Authenticated | Change password after verifying current password.                                |

### 5.3 Wedding onboarding and workspace selection

| **Method** | **Path**                 | **Access**    | **Purpose / behavior**                                                                  |
|------------|--------------------------|---------------|-----------------------------------------------------------------------------------------|
| GET        | /workspaces              | Authenticated | List active Manager workspaces when the caller has no own Admin wedding; an Admin is routed directly to their one wedding. |
| POST       | /weddings                | Authenticated | Create one wedding from validated couple/date/venue details; server grants creator ADMIN and returns 409 if the account already has an active Admin wedding. |
| GET        | /workspaces/{slug}       | Membership    | Return the requested wedding only after checking the caller's active membership.         |

The create request never accepts a role, userId, or weddingId. A partial unique index on active ADMIN memberships enforces one couple-owned wedding per account, including concurrent create requests. Partner Admin and Manager memberships are created only by accepting a matching, workspace-scoped invitation. Manager memberships may span multiple weddings.

### 5.4 Admin and Manager membership

| **Method** | **Path**                              | **Access** | **Purpose / behavior**                                                                |
|------------|---------------------------------------|------------|---------------------------------------------------------------------------------------|
| POST       | /workspaces/{slug}/invitations        | Admin only | Invite the partner as ADMIN or an eligible helper as MANAGER; role is server-selected from policy. |
| POST       | /invitations/{token}/accept           | Authenticated | Accept a valid invite only when the account email matches the invitation.             |
| GET        | /workspaces/{slug}/managers            | Admin only | List Manager memberships; do not expose password/auth secrets.                        |
| DELETE     | /workspaces/{slug}/managers/{userId}   | Admin only | Remove a Manager membership; do not delete the user’s entire account.                 |

### 5.5 Wedding settings and events

| **Method** | **Path**                              | **Access**                                                       | **Purpose / behavior**                                                          |
|------------|---------------------------------------|------------------------------------------------------------------|---------------------------------------------------------------------------------|
| GET        | /workspaces/{slug}/settings            | Management                                                       | Read settings only for a workspace where the caller has an active membership.   |
| PATCH      | /workspaces/{slug}/settings            | Admin only for protected fields; Management for permitted fields | Update wedding details with server-side field-level permissions.                 |
| POST       | /workspaces/{slug}/archive             | Admin only                                                       | Start archive workflow; revoke guest access as policy specifies.                |
| POST       | /workspaces/{slug}/deletion-requests   | Admin only                                                       | Initiate a confirmed deletion workflow; physical DB/Tigris cleanup is asynchronous. |
| GET        | /management/events                    | Management                                                       | List events with cursor pagination and optional active/status filters.          |
| POST       | /management/events                    | Management                                                       | Create event; validate local date/time, venue fields and status.                |
| GET        | /management/events/{eventId}          | Management                                                       | Read one event within this wedding.                                             |
| PATCH      | /management/events/{eventId}          | Management                                                       | Update event details; identify affected invitees for notification.              |
| DELETE     | /management/events/{eventId}          | Management                                                       | Soft-delete/cancel event; preserve history and define invite/RSVP handling.     |

### 5.6 Guests, assignments and invitation batches

| **Method** | **Path**                                       | **Access** | **Purpose / behavior**                                                                          |
|------------|------------------------------------------------|------------|-------------------------------------------------------------------------------------------------|
| GET        | /management/guests                             | Management | List guests; filters may include eventId, RSVP status, search term and cursor.                  |
| POST       | /management/guests                             | Management | Create primary guest with required email and event assignments; reject or flag duplicate email. |
| GET        | /management/guests/{guestId}                   | Management | Get guest details and event invitation summary.                                                 |
| PATCH      | /management/guests/{guestId}                   | Management | Update name/email/contact fields; preserve audit trail for important changes.                   |
| DELETE     | /management/guests/{guestId}                   | Management | Soft-delete guest, revoke access tokens and prevent further RSVP changes.                       |
| PUT        | /management/guests/{guestId}/event-invitations | Management | Replace selected event assignments; create/update guest-event records idempotently.             |
| POST       | /management/invitations/send-batch             | Management | Queue personalized invitation emails for selected guests; return 202 and a batch/job ID.        |
| POST       | /management/reminders/send                     | Management | Queue a manual reminder for selected guests or an event-based audience.                         |
| GET        | /management/email-jobs                         | Management | List batches/jobs and statuses; do not return raw tokens or provider secrets.                   |
| GET        | /management/email-jobs/{jobId}                 | Management | Inspect job state, attempts, timestamps and safe failure details.                               |
| POST       | /management/email-jobs/{jobId}/retry           | Management | Retry eligible failed jobs only; enforce idempotency and permanent-failure rules.               |

### 5.7 Guest invitation portal and RSVP

| **Method** | **Path**                            | **Access**       | **Purpose / behavior**                                                                      |
|------------|-------------------------------------|------------------|---------------------------------------------------------------------------------------------|
| POST       | /guest-access/exchange              | Invitation token | Exchange a valid invitation token for a scoped, secure guest session.                       |
| GET        | /guest-access/me                    | Guest session    | Return the guest’s own display name, assigned events and RSVP states only.                  |
| PUT        | /guest-access/party-size            | Guest session    | Set wedding-wide total party size, 1–5 including the primary guest.                         |
| PUT        | /guest-access/events/{eventId}/rsvp | Guest session    | Upsert RSVP for an event assigned to this guest; enforce \`attendanceCount \<= partySize\`. |

### 5.8 Gallery and photo operations

| **Method** | **Path**                                  | **Access**                    | **Purpose / behavior**                                                                                                              |
|------------|-------------------------------------------|-------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| GET        | /management/events/{eventId}/gallery-link | Management                    | Read current event gallery QR/link metadata without exposing stored token hashes.                                                   |
| POST       | /management/events/{eventId}/gallery-link | Management                    | Create or rotate an event gallery link; return raw link/QR payload only at creation or rotation. Rotation invalidates old QR codes. |
| POST       | /gallery/access/exchange                  | Gallery token                 | Exchange QR/link token for view/upload-only gallery session.                                                                        |
| GET        | /gallery/photos                           | Gallery session               | List ACTIVE photos for the session’s event with cursor pagination.                                                                  |
| POST       | /gallery/upload-intents                   | Gallery session               | Validate file metadata, create pending photo record and return a short-lived Tigris upload URL.                                         |
| POST       | /gallery/uploads/{photoId}/complete       | Gallery session               | Verify uploaded object exists/size/type and mark photo ACTIVE.                                                                      |
| GET        | /gallery/photos/{photoId}/view-url        | Gallery session or Management | Return a short-lived read URL for an active photo after event/gallery authorization.                                                |
| GET        | /management/photos                        | Management                    | List photos across events with filters and moderation/deletion metadata.                                                            |
| DELETE     | /management/photos/{photoId}              | Management                    | Delete photo logically, enqueue Tigris object deletion, and write audit event.                                                          |

### 5.8.1 Wedding tasks — current App Router implementation

The first implementation uses the existing unversioned Next.js route-handler convention. Admin access is checked against the signed-in user's ACTIVE membership; clients never submit `weddingId`.

| **Method** | **Path** | **Access** | **Purpose / behavior** |
|---|---|---|---|
| GET | `/api/workspace/{slug}/tasks` | Admin only | List wedding-scoped tasks. |
| POST | `/api/workspace/{slug}/tasks` | Admin only | Create a task with title and optional `dueDate` (`YYYY-MM-DD`). |
| PATCH | `/api/workspace/{slug}/tasks/{taskId}` | Admin only | Edit title/due date or set status to `OPEN` or `COMPLETED`. |
| DELETE | `/api/workspace/{slug}/tasks/{taskId}` | Admin only | Remove a task only when it belongs to the authorized wedding. |

State-changing requests require same-origin validation. Managers receive no task access until their task permissions are agreed.

### 5.9 Expenses

| **Method** | **Path**                         | **Access** | **Purpose / behavior**                                                                 |
|------------|----------------------------------|------------|----------------------------------------------------------------------------------------|
| GET        | /management/expenses             | Management | List expenses with category, payment status, date range and cursor filters.            |
| POST       | /management/expenses             | Management | Create expense with total payable and amount paid; compute pending amount server-side. |
| GET        | /management/expenses/summary     | Management | Return total payable, total paid, total pending and category totals.                   |
| GET        | /management/expenses/{expenseId} | Management | Read one expense record.                                                               |
| PATCH      | /management/expenses/{expenseId} | Management | Update expense fields; validate amounts and recompute pending amount.                  |
| DELETE     | /management/expenses/{expenseId} | Management | Delete/archive expense with audit history.                                             |

### 5.10 Vendor discovery and livestream administration

| **Method** | **Path**                    | **Access**           | **Purpose / behavior**                                                                     |
|------------|-----------------------------|----------------------|--------------------------------------------------------------------------------------------|
| GET        | /vendors/search             | Public or Management | Search external provider near the wedding venue; filter by category and cursor/page token. |
| GET        | /vendors/{providerVendorId} | Public or Management | Get provider-sourced details; no internal favorites or bookings in V1.                     |
| GET        | /management/livestream      | Management           | Read livestream configuration.                                                             |
| PUT        | /management/livestream      | Management           | Set/replace the YouTube URL and display state; validate allowed YouTube URL formats.       |

### 5.11 Audit, provider webhook and scheduled jobs

| **Method** | **Path**                       | **Access**                                     | **Purpose / behavior**                                                             |
|------------|--------------------------------|------------------------------------------------|------------------------------------------------------------------------------------|
| GET        | /management/audit-events       | Management; Admin may see sensitive categories | Cursor-paginated audit history filtered by actor, action and date.                 |
| POST       | /webhooks/email-provider       | Provider signature                             | Receive signed delivery/bounce/complaint events; deduplicate by provider event ID. |
| GET        | /cron/process-email-outbox     | CRON_SECRET only                               | Claim and process a bounded set of pending email jobs.                             |
| GET        | /cron/send-reminders           | CRON_SECRET only                               | Find eligible pending RSVP/upcoming-event reminders and enqueue idempotently.      |
| GET        | /cron/cleanup-orphaned-uploads | CRON_SECRET only                               | Find stale pending uploads and enqueue Tigris cleanup.                                 |

## 6. Detailed Request and Response Contracts

### 6.1 Error response envelope

> {
>
> "error": {
>
> "code": "RSVP_PARTY_SIZE_EXCEEDED",
>
> "message": "Attendance cannot exceed your declared party size.",
>
> "details": { "partySize": 3, "attendanceCount": 4 },
>
> "requestId": "req_01J..."
>
> }
>
> }

### 6.2 Login

> POST /api/v1/auth/login
>
> { "email": "manager@example.com", "password": "\<password\>" }
>
> 200 OK
>
> { "data": { "user": { "id": "...", "email": "manager@example.com", "displayName": "Asha" },
>
> "membership": { "weddingId": "...", "role": "MANAGER" } } }
>
> Set-Cookie: \_\_Host-mmm_session=\<opaque\>; HttpOnly; Secure; SameSite=Lax; Path=/

### 6.3 Create guest and assign events

> POST /api/v1/management/guests
>
> {
>
> "name": "Rahul Sharma",
>
> "email": "rahul@example.com",
>
> "eventIds": \["\<haldiEventId\>", "\<weddingEventId\>"\]
>
> }
>
> 201 Created
>
> { "data": { "guestId": "...", "email": "rahul@example.com",
>
> "eventInvitations": \[
>
> { "eventId": "\<haldiEventId\>", "invitationStatus": "NOT_SENT", "rsvpStatus": "PENDING" },
>
> { "eventId": "\<weddingEventId\>", "invitationStatus": "NOT_SENT", "rsvpStatus": "PENDING" }
>
> \] } }

Create the guest record and selected event assignments as one logical operation. Do not automatically send an email unless the request explicitly requests sending; the preferred V1 flow separates data entry from the batch-send command.

### 6.4 Send invitations in a batch

> POST /api/v1/management/invitations/send-batch
>
> Idempotency-Key: invite-batch-2026-10-20-001
>
> { "guestIds": \["\<guest1\>", "\<guest2\>"\], "includeAssignedEvents": true }
>
> 202 Accepted
>
> { "data": { "batchId": "...", "queued": 2, "skipped": 0 },
>
> "meta": { "status": "QUEUED" } }

The request creates durable email-job records and returns quickly. A background processor sends emails in provider-supported batches. Each recipient gets a personalized message and the token for that guest must never be included in logs or exposed to other recipients.

### 6.5 Guest link exchange and RSVP

> POST /api/v1/guest-access/exchange
>
> { "token": "\<opaque-invitation-token\>" }
>
> 200 OK + Set-Cookie: \_\_Host-mmm_guest=\<scoped-session\>; HttpOnly; Secure; SameSite=Lax
>
> { "data": { "guest": { "name": "Rahul Sharma" }, "assignedEvents": \[ ... \] } }
>
> PUT /api/v1/guest-access/party-size
>
> { "partySize": 4 }
>
> PUT /api/v1/guest-access/events/\<eventId\>/rsvp
>
> { "status": "ATTENDING", "attendanceCount": 3 }
>
> 200 OK
>
> { "data": { "eventId": "...", "status": "ATTENDING", "attendanceCount": 3,
>
> "eventHeadcount": 86 } }

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<thead>
<tr class="header">
<th><p><strong>Recommended RSVP invariant — confirm before implementation</strong></p>
<p>Proposed model: `partySize` is the total group size for the wedding, including the primary guest, with a range of 1–5 (the primary guest plus up to four companions). Each event RSVP sets `attendanceCount`, which includes the primary guest when attending and must be between 1 and `partySize`; for a declined RSVP it is 0. The same partySize applies across all functions; it is not reset per event. Because companion names are not collected, the system cannot deduplicate companions as named individuals across functions.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### 6.6 Create photo upload intent

> POST /api/v1/gallery/upload-intents
>
> { "fileName": "IMG_1234.jpg", "contentType": "image/jpeg", "sizeBytes": 4820311 }
>
> 201 Created
>
> { "data": { "photoId": "...", "uploadUrl": "\<short-lived-presigned-url\>",
>
> "method": "PUT", "requiredHeaders": { "Content-Type": "image/jpeg" },
>
> "expiresAt": "2026-10-20T15:00:00Z" } }
>
> PUT \<uploadUrl\> // browser sends file bytes directly to Tigris
>
> POST /api/v1/gallery/uploads/\<photoId\>/complete
>
> {}

The API must generate a random Tigris object key; clients cannot choose arbitrary object keys. On completion, the server confirms the object exists and matches expected size/content constraints. Only ACTIVE photos appear in listing responses. Guests have no DELETE photo endpoint.

<img src="assets/api/media/image2.png" title="Photo upload lifecycle" style="width:6.65in;height:2.38483in" alt="Photo upload flow: exchange event gallery link, create upload intent, upload photo bytes directly to private Tigris, verify completion, then show active photo with a short-lived read URL." />

*Figure 2. Direct-to-Tigris upload lifecycle; the application API handles authorization and metadata, not the photo bytes.*

### 6.7 Create or update an expense

> POST /api/v1/management/expenses
>
> {
>
> "title": "Catering advance",
>
> "category": "CATERING",
>
> "vendorName": "Example Caterers",
>
> "amountPayablePaise": 10000000,
>
> "amountPaidPaise": 3000000,
>
> "incurredAt": "2026-10-20T00:00:00+05:30",
>
> "notes": "Advance paid"
>
> }
>
> 201 Created
>
> { "data": { "amountPayablePaise": 10000000, "amountPaidPaise": 3000000,
>
> "amountPendingPaise": 7000000, "paymentStatus": "PARTIALLY_PAID" } }

Pending amount is computed server-side as payable minus paid. V1 keeps totals only; it does not maintain a separate payment transaction history. Overpayment is rejected unless product requirements explicitly change.

### 6.8 Vendor discovery

> GET /api/v1/vendors/search?category=PHOTOGRAPHER&limit=20

The service resolves the wedding venue coordinates from stored wedding settings and calls the selected external provider server-side. Do not allow a caller to override the venue with arbitrary coordinates for the wedding’s normal vendor page unless a future feature explicitly supports alternate locations. Provider API keys stay on the server.

## 7. Core Business Rules Enforced by APIs

| **Rule**                     | **Required enforcement**                                                                                                                                                                             |
|------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Tenant isolation             | Resolve the requested workspace from its slug, then load an ACTIVE membership for the authenticated user. Apply that weddingId to every query; reject cross-wedding IDs.                            |
| Admin and Manager roles      | Only Admin can add/remove Manager memberships. Managers cannot mutate role assignments or Admin accounts.                                                                                            |
| Unique guest within wedding  | Normalize email and rely on a MongoDB unique compound index. Duplicate create returns 409 with a safe reference to the existing guest for authorized management users.                               |
| Guest RSVP eligibility       | Guest session must map to an active guest record and the event must have an active invitation for that guest.                                                                                        |
| One response per guest/event | Use a unique index on \`(weddingId, guestId, eventId)\` and upsert RSVP state rather than insert duplicates.                                                                                         |
| Wedding-wide +4 limit        | Maintain \`partySize\` once per primary guest, 1–5 including the primary guest. Every event’s attendanceCount must be \<= partySize. Do not multiply the allowed party size by the number of events. |
| Event headcount              | Compute from active RSVP records for the event; clearly distinguish headcount sum from unique wedding-wide people, because companion identities are not collected.                                   |
| No guest photo deletion      | No guest/gallery route implements DELETE. Deletion requires a management session and server-side role check.                                                                                         |
| Expense arithmetic           | Require 0 \<= amountPaidPaise \<= amountPayablePaise; compute \`amountPendingPaise\` on the server.                                                                                                  |
| Batch email durability       | Persist emailJobs before sending; claim with a lease; retry transient failures with backoff; deduplicate provider webhooks.                                                                          |
| Photo lifecycle              | Only ACTIVE photos are listed. Expired/abandoned PENDING uploads are cleaned asynchronously; Tigris deletion and DB state must be reconciled.                                                            |
| Archive/delete               | Reject public guest access after archive according to policy. Destructive deletion is an asynchronous, auditable workflow, not one unbounded request.                                                |

## 8. Email Jobs, Reminders and Webhooks

### 8.1 Batch invitation request behavior

> **1.** Validate actor role, guest IDs, event assignments and guest email addresses.
>
> **2.** Create one email job per recipient with a stable idempotency key and a snapshot of the events/details needed for that message.
>
> **3.** Return HTTP 202 and the batch/job identifiers without waiting for the external provider to finish delivery.
>
> **4.** A bounded processor atomically claims queued jobs using a lease to avoid two workers sending the same job simultaneously.
>
> **5.** Call the provider in supported batches; store per-recipient provider IDs and status. Retry transient failures with exponential backoff and jitter.
>
> **6.** Never auto-retry permanent bounces or complaints. Allow authorized manual retry only when the provider status and email address make retry appropriate.

### 8.2 Automatic reminders

- Scheduled job finds upcoming event invitations that have RSVP status PENDING, then enqueues reminder jobs.
- Guests who declined an event must not receive an attendance reminder for that event.
- Use a deterministic reminder key such as wedding + event + guest + reminder type + schedule window to prevent duplicates.
- Manual reminders use the same queue and delivery pipeline as invitations.

### 8.3 Provider webhook

- Verify provider signature before trusting the event body.
- Deduplicate by provider event ID using a unique index.
- Map provider events to safe internal states such as DELIVERED, BOUNCED, COMPLAINED or FAILED. Delivery status is independent from RSVP status.
- Return quickly after durable event ingestion; do not perform long email or gallery workflows synchronously in the webhook request.

### 8.4 Cron/internal endpoints

Cron endpoints are not application features and must not be callable by ordinary users. Require the deployment platform’s cron secret (for example, a constant-time checked \`CRON_SECRET\`) and process bounded work per invocation. If the chosen Vercel plan or runtime cannot meet scheduling/retry needs, move the processor to a compatible queue/worker service without changing public API contracts.

## 9. Security and Privacy Requirements

- HTTPS only; secure, HttpOnly, SameSite cookies for management and scoped guest sessions.
- Password hashing with a modern password-hashing algorithm and appropriate work factor; never log credentials, reset tokens or raw access tokens.
- Rate limits for login, password reset, guest token exchange, RSVP writes, gallery listing and upload-intent creation.
- CSRF defenses for cookie-based state changes; strict origin/CORS policy; content security policy and secure headers.
- Server-side schema validation; reject unknown fields on sensitive objects to avoid mass assignment.
- Object-level authorization for every event, guest, photo and expense ID; return no private details when access fails.
- Tigris bucket is private. Presigned URLs are short-lived and scoped to one object and operation.
- Photo upload allowlist for safe image types, maximum file size, actual content verification and randomized object keys. Never trust filename or Content-Type alone.
- Public gallery link provides only view/upload capability. Raw link tokens are hashed in storage and can be revoked/rotated.
- Provider API keys, MongoDB credentials, Tigris secrets, cron secret and session secret are environment secrets, never client bundle variables.
- Audit role changes, guest deletion, expense changes, photo deletion, gallery-link rotation and wedding archive/deletion.
- Privacy: public landing endpoints expose only approved public wedding fields; guest RSVP endpoints return only the caller’s own guest view.

## 10. Standard Errors and HTTP Status Codes

| **HTTP** | **Code example**                 | **When used**                                                                        |
|----------|----------------------------------|--------------------------------------------------------------------------------------|
| 200      | OK                               | Read/update succeeds or an idempotent command completes synchronously.               |
| 201      | CREATED                          | A resource was created.                                                              |
| 202      | ACCEPTED                         | Email batch, archive, delete or cleanup task accepted for asynchronous processing.   |
| 204      | NO_CONTENT                       | Successful delete/revoke with no body.                                               |
| 400      | INVALID_REQUEST                  | Malformed JSON, invalid query parameters or missing required fields.                 |
| 401      | AUTHENTICATION_REQUIRED          | No valid session or invalid login/token.                                             |
| 403      | FORBIDDEN                        | Authenticated caller lacks role or scoped capability.                                |
| 404      | NOT_FOUND                        | Resource is absent or not visible within this caller’s scope.                        |
| 409      | DUPLICATE_GUEST / STATE_CONFLICT | Duplicate normalized email, existing membership or invalid concurrent state.         |
| 410      | LINK_EXPIRED_OR_REVOKED          | Guest/gallery capability token expired, revoked or no longer valid.                  |
| 413      | FILE_TOO_LARGE                   | Upload exceeds configured maximum size.                                              |
| 415      | UNSUPPORTED_MEDIA_TYPE           | Upload format is not supported.                                                      |
| 422      | BUSINESS_RULE_VIOLATION          | Attendance exceeds party size; paid amount exceeds payable; RSVP event not assigned. |
| 429      | RATE_LIMITED                     | Caller exceeded a documented rate limit.                                             |
| 500      | INTERNAL_ERROR                   | Unexpected server error; response must not expose stack traces or secrets.           |
| 502/503  | UPSTREAM_UNAVAILABLE             | Email/vendor provider unavailable or temporarily failing.                            |

Error \`message\` is safe for user display; \`details\` contains only field-level validation information the caller may see. Logs should include \`requestId\`, route, status and actor type, but not secrets, raw tokens or full invitation URLs.

## 11. Consistency, Concurrency and Retry Behavior

### 11.1 MongoDB writes

- Use unique indexes as the final protection against duplicate guests, memberships, guest-event invitations, RSVP records and provider webhook events.
- Use a MongoDB transaction when a business action requires a guest plus multiple event-invitation records to succeed together, subject to cluster capabilities and transaction cost.
- Do not hold a database transaction open while calling email, vendor or Tigris APIs. Commit state first, then enqueue durable work.

### 11.2 Concurrent RSVP edits

The RSVP write must validate the current \`partySize\` and event assignment, then update the unique guest/event RSVP safely. Use optimistic concurrency (such as a version field) or a short transaction/conditional update where multiple records must be coordinated. Concurrent changes must not allow an event’s attendanceCount to exceed the current guest partySize. The returned headcount may be a current calculation or a cache updated from the authoritative RSVP records; if cached, provide a reconciliation job.

### 11.3 Upload retries

Upload-intent creation accepts an idempotency key or creates a clearly distinct pending upload. Completion is idempotent: repeating completion for an already ACTIVE photo returns the active state, not a duplicate gallery item. A cleanup process removes expired pending records and any corresponding Tigris objects.

### 11.4 Deletion semantics

Photo and guest deletions are multi-step and auditable. First mark the database record as DELETING/DELETED and enqueue physical object/token cleanup. Retry failed object deletions; do not report permanent completion until the system has reached the defined terminal state. For wedding deletion, document backup-retention caveats explicitly.

## 12. Performance and Capacity Targets

Initial planning target: up to 5,000 primary guest records, with variable event counts; 100 concurrent gallery viewers; 25 simultaneous photo uploads; and approximately 15,000 photos as an initial capacity-sizing scenario. These are validation targets, not guarantees. Tigris handles file bytes and image delivery; MongoDB stores only metadata and business records.

| **Area**             | **API-level design choice**                                                                                                           |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| Guest list           | Indexed filters by normalized email, event assignment, RSVP status and stable cursor sort.                                            |
| Attendance dashboard | Use aggregation queries or a precomputed summary for dashboard display. Keep RSVP records authoritative and provide a reconcile path. |
| Images               | Short-lived direct-to-Tigris PUT URLs; paginate gallery metadata; avoid returning thousands of signed URLs in one payload.                |
| Email                | Queue each recipient independently; bounded worker batches, leases, retry/backoff and provider rate awareness.                        |
| Vendor search        | Server-side provider call, caching where permitted by provider terms, and graceful fallback on upstream failure.                      |
| Request budgets      | Set body-size limits; keep requests short; long-running sends/imports/deletions return 202 and run asynchronously.                    |
| Observability        | Measure endpoint latency, 4xx/5xx rates, email queue age, retry counts, upload failures and Tigris cleanup backlog.                       |

## 13. Audit and Observability

- Audit record fields: actor user ID or \`SYSTEM\`, action, entity type/ID, timestamp, request ID and redacted change summary.
- Never store passwords, raw access tokens, private signed Tigris URLs or complete email body tokens in audit payloads.
- Log structured event IDs for invite sends, reminder runs, RSVP updates, photo upload transitions, photo deletions and expense changes.
- Alert/monitor on rising failed login counts, provider bounces, stuck email jobs, expired upload backlogs, repeated Tigris deletion failures and cron execution gaps.

## 14. Testing Requirements

### 14.1 Contract and validation tests

- Every endpoint rejects malformed JSON, unknown fields where security-sensitive, invalid IDs and invalid enum values.
- Error envelope and status codes are consistent; no stack traces or secret values appear in responses.
- Cursor pagination is stable under inserts and does not skip or duplicate records under normal iteration.
- Idempotency keys return the prior result for retries and reject key reuse with a different payload.

### 14.2 Authorization tests

- Manager cannot add/remove another Manager or modify Admin membership.
- Guest invitation session cannot fetch a different guest or uninvited event.
- Gallery session cannot invoke or simulate deletion of any photo.
- Public landing and vendor endpoints do not leak guest roster, email addresses, expenses or internal tokens.
- Archived wedding rejects new RSVP writes and gallery uploads according to policy.

### 14.3 Domain and concurrency tests

- Duplicate email guest creation returns a controlled 409 and does not create duplicate event assignments.
- A guest partySize cannot exceed five, and attendanceCount cannot exceed the declared partySize.
- A guest cannot RSVP to an event not assigned to them.
- Expense pending calculation equals payable minus paid and rejects negative values or overpayment.
- Two concurrent RSVP updates do not leave duplicate guest/event RSVP documents.
- Email provider webhook duplicates do not double-change delivery state.
- Upload completion is idempotent; expired and failed uploads are eventually cleaned up.

### 14.4 Load and failure tests

- Load-test guest lookup and event headcount with 5,000 guests across representative functions.
- Simulate 25 concurrent photo upload clients and 100 gallery viewers.
- Simulate email-provider timeout, rate limit, hard bounce and webhook retry.
- Simulate worker crash after claiming an email job; ensure lease expiry enables safe recovery without uncontrolled duplicate send.
- Simulate Tigris success followed by database failure and database success followed by Tigris deletion failure; verify reconciliation.

## 15. Open Assumptions and Decisions to Confirm

| **Item**                          | **Current baseline**                                                                                                                               | **Why it matters**                                                                                         |
|-----------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| Workspace creation               | A signed-in creator receives the first ADMIN membership only when the server creates a new wedding workspace. Partner Admin and Manager memberships require workspace-scoped invitations.              | Supports couple self-service without allowing arbitrary role changes or cross-workspace access.            |
| Account activation                | Email/password accounts may be registered; email verification is recommended before workspace creation and before accepting an invitation.                                                     | Defines onboarding and anti-abuse behavior.                                                                |
| Shared guest email                | Current baseline is one primary guest/contact record per normalized email in a wedding; duplicates are warned/reused rather than silently created. | If two invitees share one email but need independent RSVP, a separate contact/invitee model may be needed. |
| Guest-wide party size             | Store one \`partySize\` from 1–5 and one \`attendanceCount\` per invited event. Companion identities are not collected.                            | Accurately enforces max party size, but cannot compute unique unnamed companions across functions.         |
| Invitation token expiry           | Recommend configurable expiration and revocation; exact duration to be set before launch.                                                          | Balances convenience and security.                                                                         |
| Gallery link lifetime             | Recommend revocable/rotatable event links; exact expiry policy to be set.                                                                          | Anyone with link can view/upload; links may be forwarded.                                                  |
| Email provider and cron frequency | Provider batch size, send limits, reminder cadence and cron plan are configuration decisions.                                                      | Avoid hard-coding provider limits and schedule assumptions.                                                |
| Vendor provider                   | Search provider and field/terms coverage remain to be selected.                                                                                    | Coverage for Indian wedding venues and vendor categories may vary.                                         |
| Expense deletion                  | Soft-delete/audit proposed; final recovery policy to be agreed.                                                                                    | Prevents accidental loss of financial records.                                                             |
| Deletion and backup retention     | Admin can archive or initiate deletion; backups may retain copies until backup expiry unless an explicit purge policy is implemented.              | Must be transparent about what “delete” means.                                                             |

## 16. Implementation Checklist

> **1.** Define shared TypeScript schemas and enums for role, RSVP state, invitation delivery status, photo state, expense category and error codes.
>
> **2.** Implement authentication/session middleware and wedding-membership authorization before building data endpoints.
>
> **3.** Create unique MongoDB indexes for user email, wedding+guest normalized email, wedding+guest+event invitation, RSVP guest/event and provider webhook event ID.
>
> **4.** Implement guest access-token exchange and gallery-token exchange as separate, scoped capabilities.
>
> **5.** Implement event/guest/RSVP APIs and automate domain invariant tests.
>
> **6.** Implement email outbox and batch invitations before scheduled reminders.
>
> **7.** Implement Tigris upload intent, object verification and authorized deletion with cleanup retries.
>
> **8.** Implement expense totals, vendor proxy and livestream settings.
>
> **9.** Add audit events, structured logs, rate limits, cron authentication and environment-secret checks.
>
> **10.** Run security, load, provider-failure and recovery tests before the wedding.

## Appendix A. Suggested TypeScript Domain Types

> type Role = "ADMIN" \| "MANAGER";
>
> type RsvpStatus = "PENDING" \| "ATTENDING" \| "DECLINED";
>
> type InvitationDeliveryStatus = "NOT_SENT" \| "QUEUED" \| "SENT" \| "DELIVERED" \| "BOUNCED" \| "FAILED";
>
> type PhotoStatus = "PENDING_UPLOAD" \| "ACTIVE" \| "DELETING" \| "DELETED" \| "FAILED";
>
> type ExpensePaymentStatus = "UNPAID" \| "PARTIALLY_PAID" \| "PAID";
>
> type GuestParty = { guestId: string; partySize: number }; // partySize: 1..5 incl. primary guest
>
> type EventRsvp = { guestId: string; eventId: string; status: RsvpStatus; attendanceCount: number; respondedAt?: string };
>
> type ExpenseAmounts = { amountPayablePaise: number; amountPaidPaise: number; amountPendingPaise: number }; // pending is server-calculated

## Appendix B. Example Standard Error Codes

| **Code**                      | **Meaning**                                                               |
|-------------------------------|---------------------------------------------------------------------------|
| AUTHENTICATION_REQUIRED       | No valid management or scoped guest session.                              |
| FORBIDDEN                     | The current actor lacks the required role/capability.                     |
| EMAIL_ALREADY_EXISTS          | A guest with this normalized email already exists in this wedding.        |
| MANAGER_ACCOUNT_NOT_FOUND     | Admin attempted to assign a Manager without a registered user account.    |
| EVENT_NOT_INVITED             | Guest RSVP targets an event without an active invitation.                 |
| RSVP_PARTY_SIZE_EXCEEDED      | The event attendance count exceeds the guest’s declared total party size. |
| GALLERY_LINK_EXPIRED          | Gallery capability is expired, revoked or invalid.                        |
| UPLOAD_INTENT_EXPIRED         | Presigned upload URL or pending photo record has expired.                 |
| UPLOAD_VERIFICATION_FAILED    | Uploaded object is missing or does not match expected metadata.           |
| EXPENSE_AMOUNT_INVALID        | Money fields are negative or paid amount exceeds payable amount.          |
| IDEMPOTENCY_KEY_REUSED        | Same idempotency key was sent with a different request payload.           |
| UPSTREAM_PROVIDER_UNAVAILABLE | Email or vendor provider is temporarily unavailable.                      |
