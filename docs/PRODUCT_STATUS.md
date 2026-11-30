# Make My Marriage — Product Status

- **Status date:** 2026-11-30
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
| Helper access | Managers are helpers invited by Admins. A Manager may assist other couples without creating another Admin wedding. |
| Guest access | Guests do not create accounts; access is through wedding-scoped invitation links. |
| Sign-in destination | After sign-in, open the couple's wedding directly. Preserve an explicitly requested private workspace URL through sign-in. |
| Product shape | A wedding website for guests plus a private planning workspace for the couple and invited helpers. |

## Delivery status

| Area | Status | Current implementation / remaining work |
|---|---|---|
| Brand and public landing page | **Implemented (baseline)** | Responsive Make My Marriage landing page and brand lockup are in the app. The guest-facing site for an individual wedding still needs to be built. |
| Local database setup | **Implemented (baseline)** | Server-only MongoDB connection, environment template, and database index setup script are present. MongoDB Node.js driver 6.22 is used with the project's Node 20.9 minimum. Existing data must be checked before applying the one-Admin-wedding unique index if legacy duplicate Admin memberships exist. |
| Account registration and sign-in | **Implemented (baseline)** | Email/password registration and sign-in, password hashing, session creation, and sign-out endpoints exist. Email verification, password reset, and rate limiting are not implemented. |
| Request hardening | **In progress** | Inputs are validated and same-origin checks are used. JSON size checking currently relies on `Content-Length`; a streamed body limit is still needed. Sign-out UI should report a failed revocation instead of silently resetting. |
| Wedding setup | **Implemented (baseline)** | Signed-in users can enter couple names, date, and venue; the creator becomes Admin. The API and partial unique index enforce at most one active Admin wedding per account. Editing setup details and inviting the partner are not implemented. |
| Workspace access | **Implemented (baseline)** | Membership-scoped private workspace route, Admin/Manager role display, direct sign-in routing to the couple's own wedding, and return-to-destination behavior are present. Manager invitations and access management UI are not implemented. |
| Couple dashboard | **Preview only** | Admin-only route and dashboard preview exist. It currently labels all planning areas “Coming soon”; no operational dashboard data is available yet. |
| Wedding events and schedule | **Not started** | Needed for functions, dates, times, and venues. |
| Guest list, invitations, and RSVPs | **Not started** | Product design calls for guest accounts to remain unnecessary and invitations/RSVPs to use scoped links. |
| Public wedding website editor | **Not started** | Per-wedding guest-facing pages, theme/content editing, and preview/publish behavior remain to be built. |
| Manager access | **Not started** | Admin-only invite, accept, and revoke flows are not yet present in the product. |
| Gallery, livestream, vendors, expenses | **Not started** | These are in the product reference docs but have no working feature flows in the current app. |
| Production deployment | **Not started** | Local preview is available; production hosting, production database, monitoring, and operational readiness are not established here. |

## Suggested next milestones

These are sequencing recommendations, not implemented commitments. Keep each milestone small enough to review and demonstrate.

1. **Finish the account and access foundation:** email verification, request-rate limits and byte limits, password reset, and visible sign-out errors; then build partner Admin and Manager invitations.
2. **Build the wedding website itself:** editable guest-facing content and theme, with a safe preview/publish flow.
3. **Build core planning:** wedding functions and schedule, then guest list, invitations, and event-specific RSVPs.
4. **Build the couple dashboard from real data:** upcoming functions, RSVP progress, and outstanding responses.
5. **Add later modules from the PRD:** gallery, livestream, vendor discovery, and expense tracking.
6. **Prepare production:** security review, automated checks, backups, monitoring, and deployment configuration before real couple data is used.

## Update log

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
