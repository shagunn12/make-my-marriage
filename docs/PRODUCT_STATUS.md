# Make My Marriage — Product Status

### 2026-12-20 — Product status audit and workspace feature build

- Rechecked the status table against the repository and latest manual QA. The Vercel deployment and partner/Manager access flows exist; the previous table was stale about these areas.
- “Invitations & RSVPs” is the guest-list flow. The workspace now has one combined “Guests & RSVPs” link to that page; the duplicate navigation label has been removed.
- Workspace microcopy and controls with very small text were increased to an 11px minimum, including mobile dashboard stats/footer and guest delivery status.
- The user reports a successful invitation email and RSVP that appeared on the dashboard. This confirms a manual end-to-end success, but current Vercel sender configuration and general delivery limits are unverified. Previous failed/429 attempts have not been tied to a daily quota.
- Expenses, the dedicated People & access area, and Wedding settings are implemented locally in this milestone. They still need manual QA, commit, push, and deployment.
- The per-couple public wedding website and later PRD modules remain planned after those workspace features.

### 2026-12-04 — Responsive landing and workspace access invitations

- Refined the mobile landing hero image collage so the main couple photo, supporting image, caption, and arch scale to narrow screens without clipping.
- Matched the latest Stitch mobile landing reference’s centered hierarchy and red/gold palette; Stitch currently has no partner or Manager access screen, so the new access panel follows the existing dashboard visual system.
- Added Admin-only partner and Manager invitation creation from the dashboard, optional Resend delivery, copyable seven-day private links, pending invitation revocation, and Manager removal.
- Added authenticated acceptance: invitees sign in or register with the invited email; accepted partner access is Admin-scoped and helper access is Manager-scoped to that wedding.

### 2026-12-04 — Task date submission and invitation navigation QA

- Task add and edit now submit the native form values for both title and due date, ensuring date input values are included in the API request.
- The workspace sidebar's “Invitations & RSVPs” item now opens the working Guest list/invitation flow. Mobile quick navigation uses “Invites” and opens the same Guest list.
- Manually verified task date creation and editing in the local workspace; both displayed the saved July 2027 date. Removed the temporary QA task afterward.

- **Status date:** 2026-12-22
- **Overall state:** Task, event, guest invitation, RSVP, expense tracking, Admin access management, wedding settings, and the first Gallery slice are committed and pushed on `dev`. Expenses, People & access, Wedding settings, and Gallery still need manual QA. Local Tigris storage is configured and verified; production Tigris variables still need to be added in Vercel. A Vercel deployment exists; production readiness and unrestricted email delivery need confirmation.
- **Current working branch:** `dev`

This is the living snapshot of product scope, delivery progress, decisions, and next work. `Done` means the capability is present in the code, not that it has passed production readiness review. Update the snapshot when a milestone or product decision changes, then append a dated entry to the log. Keep routine implementation details in commits and pull requests rather than logging every line-level edit here.

## Product definition

Make My Marriage is a wedding website and planning platform for Indian couples. The platform can serve many couples, but each couple creates and manages one wedding website and its private planning workspace. A couple's Admin account cannot create another wedding. The bride and groom share Admin access to their wedding; trusted helpers can be invited as Managers; guests use scoped links and do not need accounts.

The couple-facing product should bring together the public wedding experience and the private work needed to plan it. It is not intended to be a generic tool for one account to create and switch between many weddings.

## Confirmed product decisions

| Decision | Current direction |
|---|---|
| Account model | Many couples can register separately. Each account can have at most one active Admin wedding. |
| Couple roles | Bride and groom are Admins of their shared wedding. The creator becomes the first Admin. |
| Partner access | The workspace creator is the first Admin. They invite their partner by email and may also copy a private invitation link. The partner signs up or signs in, accepts, and becomes the second Admin of that wedding. The first implementation is now available in the Admin dashboard. |
| Helper access | Only Admins can invite or remove Managers. An Admin sends a helper an email invitation and may also copy a private link; after signing up or signing in and accepting, the helper becomes a Manager for that specific wedding. Managers cannot invite or remove other Managers. Managers may send guest invitations. A Manager may assist other couples without creating another Admin wedding. |
| Guest access | Guests do not create accounts. Admins and Managers may send wedding-scoped personal invitation links that open directly to the guest's invitation and RSVP page. This personal invitation is separate from both the product landing page and the couple's public wedding homepage. |
| V1 password recovery | No “Forgot password” or self-service password reset in V1. Email verification and other security protections remain separate requirements. |
| Dashboard visibility | The comprehensive wedding overview is for Admins. Managers have a basic workspace landing page and access to event and guest tools; Manager task/dashboard scope remains limited and needs a separate product decision. |
| Sign-in destination | Admins land directly on the couple's dashboard. Preserve an explicitly requested private workspace URL through sign-in. |
| Product shape | A wedding website for guests plus a private planning workspace for the couple and invited helpers. |

## Delivery status

| Area | Status | Current implementation / remaining work |
|---|---|---|
| Brand and public landing page | **Implemented (baseline)** | Responsive Make My Marriage landing page and brand lockup are in the app. Mobile hero imagery has been adjusted against the latest Stitch mobile reference. The guest-facing site for an individual wedding still needs to be built. |
| Database and environment setup | **Implemented (baseline)** | Server-only MongoDB connection, environment template, and database index setup script are present. MongoDB Node.js driver 6.22 is used with the project's Node 20.9 minimum. The user reports connecting Atlas and configuring Vercel; production data, index migration, and backup readiness have not been audited here. |
| Account registration and sign-in | **Implemented (baseline)** | Email/password registration and sign-in, password hashing, session creation, and sign-out endpoints exist. Email verification and rate limiting are not implemented. Self-service password recovery is intentionally out of V1. |
| Request hardening | **In progress** | Inputs are validated and same-origin checks are used. JSON size checking currently relies on `Content-Length`; a streamed body limit is still needed. Sign-out UI should report a failed revocation instead of silently resetting. |
| Wedding setup and settings | **Implemented (baseline; settings local)** | Signed-in users can create a wedding and become its first Admin. Admins can now edit couple names, date, and venue from Wedding settings; the workspace slug remains stable. The API and partial unique index enforce at most one active Admin wedding per account. |
| Workspace access and Manager controls | **Implemented (first slice; dedicated page local)** | Membership-scoped private workspace, Admin-only partner/Manager invitations, account acceptance, copyable expiring links, invitation revocation, and Manager removal are implemented. The dashboard now links to a dedicated Admin-only People & access page. Email ownership verification and access-invitation rate limits remain outstanding. |
| Couple dashboard | **Implemented (baseline; expense summary local)** | Admin-only responsive dashboard follows the Stitch desktop and mobile designs, shows the couple's real wedding details, task progress, upcoming events, guest invitation/RSVP/confirmed-attendance counts, and a pending/paid expense summary. |
| Wedding tasks | **Implemented (baseline)** | Admins share a wedding-scoped task list with create, edit, due date, complete/reopen, remove, and status filters. The task page keeps workspace navigation visible on desktop and mobile. Managers do not have task access in this milestone; define their assigned-task permissions before extending the feature. |
| Wedding events and schedule | **Implemented (baseline)** | Admins and Managers can create and edit wedding-scoped events as drafts, publish/unpublish them, and archive/remove them. Saving edits to a published event returns it to draft for review. The Admin dashboard shows published upcoming events; the planner shows all active drafts and published events. |
| Guest list, invitations, and RSVPs | **Implemented (first slice; manually exercised)** | Admins and Managers can add guests, assign published functions, send personal invitations, and remove guests (revoking their active link). Guests need no account; invitation tokens are hashed at rest and exchanged for an HttpOnly cookie; RSVPs are event-specific. The user reports one successful email and RSVP reflected on the dashboard. Current production sender configuration and general delivery limits have not been verified. Provider webhooks and detailed delivery reporting remain future work; previous failures have not been tied to a daily quota. |
| Public wedding website editor | **Not started** | Per-wedding guest-facing pages, theme/content editing, and preview/publish behavior remain to be built. |
| Expenses | **Implemented (first slice; pushed on `dev`)** | Admins and Managers can add, edit, and remove wedding-scoped actual expenses with category, vendor, date, payable, and paid amounts. The list loads 50 at a time with a Load older expenses control; totals and expense count come from a server-side aggregate across every record, matching the dashboard summary. Pending and payment status are calculated from integer paise. Budget planning and receipts are not included. Manual QA and deployment remain. |
| People & access page | **Implemented (first slice; pushed on `dev`)** | The Admin-only page provides the existing partner/Manager invitation, pending invite revocation, and Manager removal controls. Managers do not receive access-management controls. Manual QA and deployment remain. |
| Wedding settings | **Implemented (first slice; pushed on `dev`)** | Admins can edit couple names, date, and venue. Managers cannot change these fields. Manual QA and deployment remain. |
| Gallery | **Implemented (first slice; pushed on `dev`; local storage verified)** | Admins and Managers can create or revoke a main gallery link and per-published-event links with locally generated QR codes. Guests can view an event album and upload JPEG, PNG, or WebP images up to 15 MB without an account; uploads are verified before they appear. Management can review and remove photos. Local Tigris bucket and browser CORS are configured. Add Tigris variables in Vercel and complete manual QA before deployment. |
| Vendor discovery | **Implemented (first slice; local search verified)** | Admins and Managers can search Google Places around an editable search area, prefilled from Wedding settings, and open business websites, phone links, or Google Maps. MongoDB-backed limits allow 8 searches per account per hour, 30 per wedding per day, and 80 across the app per day. Results are fetched on demand and not cached or stored. Local search now returns results after correcting the key value. Add the key to Vercel before deployment; the Maps Demo Key has daily limits and is intended for prototyping. Broader functional manual QA remains. |
| Livestream | **Not started** | YouTube livestream setup and guest viewing remain planned. |
| Production deployment | **Deployed (Vercel; readiness in progress)** | A Vercel deployment and production URL exist. A complete production security, database migration, backup, monitoring, and operational review has not been recorded. |

## Suggested next milestones

These are sequencing recommendations, not implemented commitments. Keep each milestone small enough to review and demonstrate.

1. **Manually review the workspace features:** Expenses, People & access, and Wedding settings; configure Tigris and manually review Gallery; then deploy the reviewed changes.
2. **Build the per-couple guest website:** public event information with editable content/theme and an explicit preview/publish flow.
3. **Finish email and account hardening:** verify production sender settings for general guest email, make provider failures diagnosable, and add email verification, endpoint rate limits, streamed request-size limits, and visible sign-out errors.
4. **Continue later PRD modules:** livestream setup and the couple-facing public wedding website.
5. **Complete production operations:** security review, index/data migration review, backups, monitoring, and recovery procedures.

## Update log

### 2026-12-22 — Gallery committed and pushed

- Committed and pushed the first Gallery slice and Tigris storage configuration to `dev`, including guest album links, QR codes, upload and review flows, and the workspace navigation entry.
- Local Tigris credentials and bucket CORS were configured after this commit; manual QA and production deployment remain.

### 2026-12-22 — Local Gallery storage configured

- Created the configured Tigris bucket and set browser CORS for `http://localhost:3000` and the current Vercel site.
- Verified a presigned image upload and bucket read, then removed the temporary test object. TypeScript typecheck passed.
- Production storage still needs the Tigris variables added to Vercel before Gallery is deployed; manual Gallery QA remains.

### 2026-12-22 — Vendor discovery first slice and Gallery card refinement

- Added an Admin/Manager Vendors page that searches Google Places around an editable search area (prefilled from Wedding settings), with links to business websites, phone numbers, and Google Maps where available. Results are fetched on demand and not persisted.
- Added Google Maps attribution and a setup guide for the server-only `GOOGLE_MAPS_API_KEY`. After correcting an accidental `==` suffix in the local key, live search returned vendor results with available contact and map links. Configure the key in Vercel before production use; Google's Demo Key is prototype-only, has a current documented quota of 100 requests/day per supported API, and does not return photos or reviews.
- Added sample wedding imagery to the two Gallery album cards and adjusted spacing and CTA alignment. The imagery is decorative; guest-uploaded photos remain in Recent photos.
- Added visible inline validation for an empty vendor search area and aligned the search controls so validation does not shift the form. Added MongoDB-backed per-account, per-wedding, and app-wide daily request caps; Google Places results are not cached.
- The Gallery spacing and demo covers were visually reviewed locally, and editable-area vendor search was verified in the local app. TypeScript validation and broader functional manual QA remain pending.

### 2026-12-21 — Gallery foundation and expense pagination

- Removed the fixed 500-expense list ceiling. Expense records now load 50 at a time with older pages available, while page totals come from a server aggregation over all expenses, matching the dashboard summary.
- Built the first wedding gallery slice: main and event-scoped guest links, local QR generation, direct browser uploads to private Tigris storage, MongoDB photo metadata, verified image types/size, paginated viewing, and Admin/Manager deletion.
- Switched the storage adapter to Tigris at the user's direction. Photo storage remains unavailable until Tigris credentials are configured in local and deployment environments and bucket CORS allows the app origin. Its free tier has monthly storage/request caps; usage beyond those caps can cost money.
- TypeScript typecheck passed; manual QA and production storage setup remain.

### 2026-12-21 — Expense list pagination and totals

- Fixed the 500-record ceiling by paging through expenses 50 at a time so older records remain accessible for review and editing.
- The Expenses page now gets payable, paid, pending, and count totals from a wedding-scoped server aggregation across all records, matching the dashboard calculation regardless of how many rows are loaded.
- Added a visible “Showing X of Y expenses” count and a control to load older records. TypeScript typecheck and diff whitespace checks passed; manual QA remains.

### 2026-12-20 — Confirmed next workspace features

- Confirmed that Expenses, a dedicated People & access page, and Wedding settings have not started and are the next features to build.
- Existing partner/Manager invitations and guest invitations/RSVPs remain part of the current product baseline; they are not counted as new work for these modules.

### 2026-12-20 — Expenses, People & access, Wedding settings, and guest navigation

- Consolidated the workspace navigation into one “Guests & RSVPs” entry because guest invitation management and RSVP tracking are the same product area.
- Added wedding-scoped expense create, edit, and remove flows for Admins and Managers. Payable and paid amounts are saved as integer paise; pending and payment status are derived by the server. Added payable, paid, and pending totals to the Admin dashboard. No budget planner or receipt uploads were added.
- Moved partner and Manager access controls to a dedicated Admin-only People & access page and kept a summary link on the Admin dashboard. Manager access remains limited to wedding data features.
- Added an Admin-only Wedding settings page to edit the couple's names, wedding date, and venue without changing the workspace slug.
- Updated local product status to reflect the implementation. TypeScript typecheck and `git diff --check` passed; manual QA, commit, push, and deployment remain.

### 2026-12-01 — V1 password recovery and dashboard roles

- Confirmed that self-service “Forgot password” and password reset are out of scope for V1.
- Confirmed that the comprehensive wedding overview should be Admin-only.
- Recommended a limited Manager work area for assigned tasks instead of access to the couple’s full dashboard; exact Manager visibility remains to be confirmed before implementation.

### 2026-12-01 — Guest invitation permissions and destinations

- Confirmed that Admins retain overall workspace control, including inviting and removing Managers; Managers cannot manage other Managers.
- Confirmed that both Admins and Managers may send guest invitations.
- Clarified that a guest's personal invitation link opens directly to that guest's wedding invitation and RSVP page. It is separate from the platform's product landing page and the couple's public wedding homepage.
- Guest invitations, event details, and RSVP flows remain planned and are not implemented yet.

### 2026-12-04 — Shared workspace navigation, event planning first slice, and landing visuals

- Reused the same workspace navigation and active-page state on Dashboard, Tasks, and Events pages; sign-out is available from the Dashboard and Tasks top navigation.
- Added an event planner with suggested function names (Haldi, Mehendi, Sangeet, Wedding ceremony, Reception, and Bidaai) and a custom event option.
- Admins and Managers can create draft events with a date/time, optional venue details, and notes. The Events planner lists saved events, and the Admin dashboard shows the saved schedule.
- Added two locally stored Unsplash wedding photographs to the public product landing page to give the hero a more celebratory, premium feel; the Unsplash license permits free commercial use, and attribution is optional ([license](https://unsplash.com/license)).
- Event editing/cancellation, guest invitations, and RSVP flows remain planned.

### 2026-12-04 — Event updates and brand navigation

- Made the brand logo and “Make My Marriage” lockup return to the public product landing page from workspace areas.
- Added event editing and removal controls. Removal archives an event so it disappears from the active schedule while retaining its record.
- Added a workspace-scoped guest list and event-specific invitations/RSVPs in the following milestone entry. Real delivery requires `RESEND_API_KEY` plus a sender configured with `RESEND_FROM_EMAIL`.

### 2026-12-04 — Guest invitations and event-specific RSVP first slice

- Added a wedding-scoped guest list for Admins and Managers. Guests can be assigned to one or more saved events and given a party-size limit (1–5).
- Added a separate send action using the server-only Resend SDK. Each email links to a personal invitation that shows only the assigned events; guests can accept or decline each function and set attendance count without creating an account. The Admin dashboard now reports invitations sent, event replies, and confirmed attendance.
- Store only SHA-256 invitation-token hashes. Resending rotates and revokes the previous link; removing a guest also revokes their token and event assignments. Sending is rate-limited per guest.
- Added `docs/RESEND_SETUP.md` to explain environment setup and the request flow. The app key is read only on the server; no test email was sent as part of implementation.

### 2026-12-04 — Invitation, event, and workspace UI milestone

- Finished the first usable event management flow, including editing and archive/removal; event records remain available for historical references while archived events leave the active schedule.
- Added the first guest invitation and per-event RSVP flow using Resend. The implementation is ready for local configuration, but real sending still requires a verified sender address in `RESEND_FROM_EMAIL`; no email has been sent during development.
- Added invitation and RSVP metrics to the Admin dashboard, restored consistent workspace navigation across Dashboard, Tasks, Events, and Guests, and kept the product brand lockup linked to the landing page.
- Refreshed the landing page wedding imagery and updated the task empty state so it reflects completed tasks when no open tasks remain.
- Local implementation checks completed: TypeScript typecheck and `git diff --check` passed. Manual QA and production deployment remain separate steps.

### 2026-12-04 — Event publication controls guest visibility

- Addressed manual QA feedback that Draft events were still guest-visible and RSVP-enabled. New and edited events are drafts; publishing explicitly enables guest assignment and visibility.
- Guest forms offer only published events. Invitation email generation and invitation-page reads filter to published events, and the RSVP write checks publication server-side. Unpublishing hides an event from active invitations and rejects further RSVPs for it.
- The Admin dashboard schedule now lists only published events; the private Events planner continues to show both draft and published events with status controls.

### 2026-12-04 — Partner and Manager invitation flow

- Confirmed that the first Admin can invite their partner with an email and a copyable private link. The partner can create an account or sign into an existing one, accept the invitation, and become the wedding's second Admin.
- Confirmed that only an Admin can invite helpers as Managers. Helpers follow the same account and acceptance flow, then receive Manager access scoped to that wedding. At the time of this entry, the controls were still being built; later work implemented the invitation, acceptance, and removal flows.

### 2026-12-01 — Admin dashboard design implementation

- Implemented responsive Admin dashboard layouts based on the Stitch “Admin Dashboard” desktop and mobile screens.
- Admins now land on the dashboard after sign-in and wedding setup; the legacy Admin workspace URL redirects there after membership authorization.
- Dashboard displays the couple's saved names, date, and venue. Guest, RSVP, event, task, and expense areas use empty states because those data features are not implemented; Stitch sample totals are not presented as real records.
- Dashboard links and action controls for future planning modules are visibly marked unavailable until those modules are built. Managers remain outside the Admin dashboard.

### 2026-12-01 — Restore the rich red and gold brand theme

- Confirmed that dashboard and Stitch styling should use the existing rich regal red and gold palette, with EB Garamond, Inter, and Montserrat typography, instead of the muted green/neutral theme.
- Applied the existing “Royal Destination Wedding Atelier” red-and-gold design system to the Admin Dashboard desktop and mobile screens in Stitch.

### 2026-12-01 — Shared wedding task list

- Added an Admin-only, wedding-scoped task list with create, edit, optional due date, complete/reopen, remove, and status filters.
- Added a task summary on the Admin dashboard and task navigation to the full list.
- Tasks are shared by the couple's Admin accounts. Manager access and task assignment are deferred until Manager task permissions are defined.

### 2026-12-01 — Task navigation and dashboard progress

- Kept the wedding workspace navigation visible on the task page, with Tasks shown as the active area and responsive bottom navigation on mobile.
- Added a dashboard task progress bar and completed-versus-total count when tasks exist.

### 2026-11-30 — Product scope and onboarding alignment

- Clarified the product as a wedding website and planning workspace for one wedding per couple, while allowing many couples to use the platform.
- Updated onboarding and navigation so an Admin account goes directly to its existing wedding and cannot create a second active Admin wedding.
- Added a database uniqueness constraint for one active Admin wedding per account; Manager memberships remain separate.
- Improved the workspace setup status and sign-in return path. Added sign-out to onboarding and corrected sign-up copy.
- Recorded that dashboard, partner/helper invitations, public wedding-site editing, and planning tools remain incomplete.

### 2026-11-30 — Brand and workspace preview

- Replaced the undersized combined logo artwork in the app header with a separate brand mark and readable text lockup.
- Added an Admin-only dashboard preview and “Coming soon” labels for planning areas that do not yet work.

### 2026-11-30 — Authentication and workspace foundation

- Added MongoDB-backed account registration, sign-in, sign-out, server-side sessions, and password hashing.
- Added first-wedding onboarding and private membership-scoped workspace pages.
- Added project environment guidance and a MongoDB index setup script.
- Kept MongoDB on the compatible 6.x driver line for the declared Node.js 20.9 minimum.

## Engineering notes

- Keep the app as a TypeScript Next.js App Router modular monolith, with database, authentication, authorization, and provider credentials in server-only modules.
- Treat `docs/reference/PRD.md` as the feature requirements source and the latest user-confirmed decisions in this status document as authoritative when older wording conflicts.
- Before applying the partial unique Admin-membership index to an existing database, identify and resolve any accounts that already have more than one active Admin membership. No production data migration is recorded as complete.
- The current branch is `dev`. The status snapshot is documentation, not evidence that a change has been committed, pushed, or deployed.
