# Make My Marriage — Product Status

### 2026-12-04 — Responsive landing and workspace access invitations

- Refined the mobile landing hero image collage so the main couple photo, supporting image, caption, and arch scale to narrow screens without clipping.
- Matched the latest Stitch mobile landing reference’s centered hierarchy and red/gold palette; Stitch currently has no partner or Manager access screen, so the new access panel follows the existing dashboard visual system.
- Added Admin-only partner and Manager invitation creation from the dashboard, optional Resend delivery, copyable seven-day private links, pending invitation revocation, and Manager removal.
- Added authenticated acceptance: invitees sign in or register with the invited email; accepted partner access is Admin-scoped and helper access is Manager-scoped to that wedding.

### 2026-12-04 — Task date submission and invitation navigation QA

- Task add and edit now submit the native form values for both title and due date, ensuring date input values are included in the API request.
- The workspace sidebar's “Invitations & RSVPs” item now opens the working Guest list/invitation flow. Mobile quick navigation uses “Invites” and opens the same Guest list.
- Manually verified task date creation and editing in the local workspace; both displayed the saved July 2027 date. Removed the temporary QA task afterward.

- **Status date:** 2026-12-04
- **Overall state:** MVP foundations in progress; local development preview available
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
| Dashboard visibility | The comprehensive, all-wedding overview is for Admins. Recommended Manager access is a limited work area for assigned tasks; its exact scope needs confirmation before implementation. |
| Sign-in destination | Admins land directly on the couple's dashboard. Preserve an explicitly requested private workspace URL through sign-in. |
| Product shape | A wedding website for guests plus a private planning workspace for the couple and invited helpers. |

## Delivery status

| Area | Status | Current implementation / remaining work |
|---|---|---|
| Brand and public landing page | **Implemented (baseline)** | Responsive Make My Marriage landing page and brand lockup are in the app. Mobile hero imagery has been adjusted against the latest Stitch mobile reference. The guest-facing site for an individual wedding still needs to be built. |
| Local database setup | **Implemented (baseline)** | Server-only MongoDB connection, environment template, and database index setup script are present. MongoDB Node.js driver 6.22 is used with the project's Node 20.9 minimum. Existing data must be checked before applying the one-Admin-wedding unique index if legacy duplicate Admin memberships exist. |
| Account registration and sign-in | **Implemented (baseline)** | Email/password registration and sign-in, password hashing, session creation, and sign-out endpoints exist. Email verification and rate limiting are not implemented. Self-service password recovery is intentionally out of V1. |
| Request hardening | **In progress** | Inputs are validated and same-origin checks are used. JSON size checking currently relies on `Content-Length`; a streamed body limit is still needed. Sign-out UI should report a failed revocation instead of silently resetting. |
| Wedding setup | **Implemented (baseline)** | Signed-in users can enter couple names, date, and venue; the creator becomes Admin. The API and partial unique index enforce at most one active Admin wedding per account. Editing setup details remains future work. |
| Workspace access | **Implemented (first slice)** | Membership-scoped private workspace and Admin-only partner/Manager invitation creation, optional Resend email, copyable expiring links, acceptance, invitation revocation, and Manager removal are implemented. Email ownership verification and rate limits remain outstanding before production. |
| Couple dashboard | **Implemented (baseline)** | Admin-only responsive dashboard follows the Stitch desktop and mobile designs, shows the couple's real wedding details, task progress, upcoming events, and guest invitation/RSVP/confirmed-attendance counts. Expense metrics remain unavailable until that module is built. |
| Wedding tasks | **Implemented (baseline)** | Admins share a wedding-scoped task list with create, edit, due date, complete/reopen, remove, and status filters. The task page keeps workspace navigation visible on desktop and mobile. Managers do not have task access in this milestone; define their assigned-task permissions before extending the feature. |
| Wedding events and schedule | **Implemented (baseline)** | Admins and Managers can create and edit wedding-scoped events as drafts, publish/unpublish them, and archive/remove them. Saving edits to a published event returns it to draft for review. The Admin dashboard shows published upcoming events; the planner shows all active drafts and published events. |
| Guest list, invitations, and RSVPs | **Implemented (first slice; sender setup pending)** | Admins and Managers can add guests and assign them only to published functions, send a personalized Resend email, and remove guests (which revokes their active link). Guests need no account; each high-entropy invitation token is stored as a hash, exchanged for an HttpOnly cookie, shows only assigned published events, and allows separate RSVP/party-count replies. Draft or unpublished events cannot be assigned, included in sent invitations, or receive RSVPs. Delivery status is tracked as SENT/FAILED; provider webhooks, batch sending, retry queue, and detailed delivery tracking remain future work. Configure `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL` before sending real invitations. |
| Public wedding website editor | **Not started** | Per-wedding guest-facing pages, theme/content editing, and preview/publish behavior remain to be built. |
| Manager access | **Not started** | Admin-only invite, accept, and revoke flows are not yet present in the product. |
| Gallery, livestream, vendors, expenses | **Not started** | These are in the product reference docs but have no working feature flows in the current app. |
| Production deployment | **Not started** | Local preview is available; production hosting, production database, monitoring, and operational readiness are not established here. |

## Suggested next milestones

These are sequencing recommendations, not implemented commitments. Keep each milestone small enough to review and demonstrate.

1. **Finish the account and access foundation:** email verification, request-rate limits and byte limits, and visible sign-out errors; then build partner Admin and Manager invitations.
2. **Build the wedding website itself:** editable guest-facing content and theme, with a safe preview/publish flow.
3. **Complete guest management:** guest editing, invitation batch/retry workflows, provider webhooks, and delivery reporting.
4. **Add later modules from the PRD:** gallery, livestream, vendor discovery, and expense tracking.
5. **Prepare production:** security review, automated checks, backups, monitoring, and deployment configuration before real couple data is used.

## Update log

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
- Confirmed that only an Admin can invite helpers as Managers. Helpers follow the same account and acceptance flow, then receive Manager access scoped to that wedding. Manager invitation controls remain unimplemented.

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
