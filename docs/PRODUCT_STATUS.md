# Make My Marriage — Product Status

- **Status date:** 2026-12-01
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
| Partner access | The other member of the couple should join the same wedding as the second Admin. The in-app invitation flow is not built yet. |
| Helper access | Managers are helpers invited by Admins. Managers cannot invite or remove other Managers. A Manager may assist other couples without creating another Admin wedding. |
| Guest access | Guests do not create accounts; access is through wedding-scoped invitation links. |
| V1 password recovery | No “Forgot password” or self-service password reset in V1. Email verification and other security protections remain separate requirements. |
| Dashboard visibility | The comprehensive, all-wedding overview is for Admins. Recommended Manager access is a limited work area for assigned tasks; its exact scope needs confirmation before implementation. |
| Sign-in destination | Admins land directly on the couple's dashboard. Preserve an explicitly requested private workspace URL through sign-in. |
| Product shape | A wedding website for guests plus a private planning workspace for the couple and invited helpers. |

## Delivery status

| Area | Status | Current implementation / remaining work |
|---|---|---|
| Brand and public landing page | **Implemented (baseline)** | Responsive Make My Marriage landing page and brand lockup are in the app. The guest-facing site for an individual wedding still needs to be built. |
| Local database setup | **Implemented (baseline)** | Server-only MongoDB connection, environment template, and database index setup script are present. MongoDB Node.js driver 6.22 is used with the project's Node 20.9 minimum. Existing data must be checked before applying the one-Admin-wedding unique index if legacy duplicate Admin memberships exist. |
| Account registration and sign-in | **Implemented (baseline)** | Email/password registration and sign-in, password hashing, session creation, and sign-out endpoints exist. Email verification and rate limiting are not implemented. Self-service password recovery is intentionally out of V1. |
| Request hardening | **In progress** | Inputs are validated and same-origin checks are used. JSON size checking currently relies on `Content-Length`; a streamed body limit is still needed. Sign-out UI should report a failed revocation instead of silently resetting. |
| Wedding setup | **Implemented (baseline)** | Signed-in users can enter couple names, date, and venue; the creator becomes Admin. The API and partial unique index enforce at most one active Admin wedding per account. Editing setup details and inviting the partner are not implemented. |
| Workspace access | **Implemented (baseline)** | Membership-scoped private workspace route, Admin/Manager role display, direct sign-in routing to the couple's own wedding, and return-to-destination behavior are present. Manager invitations and access management UI are not implemented. |
| Couple dashboard | **Implemented (baseline)** | Admin-only responsive dashboard follows the Stitch desktop and mobile designs, shows the couple's real wedding details, and links to the shared task list. Event, guest, RSVP, and expense metrics remain empty until their modules are built. |
| Wedding tasks | **Implemented (baseline)** | Admins share a wedding-scoped task list with create, edit, due date, complete/reopen, and remove actions. Managers do not have task access in this milestone; define their assigned-task permissions before extending the feature. |
| Wedding events and schedule | **Not started** | Needed for functions, dates, times, and venues. |
| Guest list, invitations, and RSVPs | **Not started** | Product design calls for guest accounts to remain unnecessary and invitations/RSVPs to use scoped links. |
| Public wedding website editor | **Not started** | Per-wedding guest-facing pages, theme/content editing, and preview/publish behavior remain to be built. |
| Manager access | **Not started** | Admin-only invite, accept, and revoke flows are not yet present in the product. |
| Gallery, livestream, vendors, expenses | **Not started** | These are in the product reference docs but have no working feature flows in the current app. |
| Production deployment | **Not started** | Local preview is available; production hosting, production database, monitoring, and operational readiness are not established here. |

## Suggested next milestones

These are sequencing recommendations, not implemented commitments. Keep each milestone small enough to review and demonstrate.

1. **Finish the account and access foundation:** email verification, request-rate limits and byte limits, and visible sign-out errors; then build partner Admin and Manager invitations.
2. **Build the wedding website itself:** editable guest-facing content and theme, with a safe preview/publish flow.
3. **Build core planning:** wedding functions and schedule, then guest list, invitations, and event-specific RSVPs; connect dashboard metrics to those records as they ship.
5. **Add later modules from the PRD:** gallery, livestream, vendor discovery, and expense tracking.
6. **Prepare production:** security review, automated checks, backups, monitoring, and deployment configuration before real couple data is used.

## Update log

### 2026-12-01 — V1 password recovery and dashboard roles

- Confirmed that self-service “Forgot password” and password reset are out of scope for V1.
- Confirmed that the comprehensive wedding overview should be Admin-only.
- Recommended a limited Manager work area for assigned tasks instead of access to the couple’s full dashboard; exact Manager visibility remains to be confirmed before implementation.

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
