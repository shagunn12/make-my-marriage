# Project guidance

- Follow the product and technical documents in `docs/reference/`; when a decision here conflicts with older document wording, follow the latest user-confirmed decision.
- Keep `docs/PRODUCT_STATUS.md` current when a milestone is completed or a product decision changes; append a concise dated entry and distinguish implemented behavior from planned work.
- Roles: Admin means the bride and groom. Only Admins may add or remove Managers. Managers cannot change Admin or Manager access. Guests have no account and receive only scoped link access.
- Support many couples on the platform, but allow each user to hold at most one active ADMIN wedding membership. Managers may be invited to help with other weddings. Every wedding-owned query must be scoped to a wedding from a server-validated membership; never trust a client-supplied weddingId.
- Keep the application a TypeScript Next.js App Router modular monolith unless the user agrees to a change.
- Keep database, authentication, authorization, storage, and provider credentials in server-only modules. Never expose secrets or trust client-supplied roles or record ownership.
- Validate external input at runtime and enforce authorization on the server for every protected operation.
- Make changes in the requested milestone; do not implement future features prematurely.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
