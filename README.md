# Make My Marriage

Wedding management website for one wedding workspace. The project is at the initial scaffold stage; product behavior and visual design will be implemented in milestones.

## Reference documents

The current product and technical design documents are in [`docs/reference/`](docs/reference/).

## Local development

Install dependencies with your package manager, then run `npm run dev`. Configure local secrets using `.env.example` as a guide. Do not commit real credentials.

## Roles

- **Admin:** Bride and groom; exclusive access to the Admin Dashboard and management of Manager access.
- **Manager:** Family member who can manage wedding activities, but cannot change Admin or Manager access.
- **Guest:** No account; uses scoped invitation and gallery links.
