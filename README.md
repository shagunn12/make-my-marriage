# Make My Marriage

Wedding website and planning workspace for couples. Each couple manages one wedding; many couples can use the platform independently. The MVP foundations are in progress.

## Reference documents

The current product and technical design documents are in [`docs/reference/`](docs/reference/).

See [`docs/PRODUCT_STATUS.md`](docs/PRODUCT_STATUS.md) for the current product scope, implementation status, known gaps, and dated update log.

## Local development

Install dependencies with your package manager, then run `npm run dev`. Configure local secrets using `.env.example` as a guide. Do not commit real credentials.

## Roles

- **Admin:** Bride and groom; exclusive access to the Admin Dashboard and management of Manager access.
- **Manager:** Family member who can manage wedding activities, but cannot change Admin or Manager access.
- **Guest:** No account; uses scoped invitation and gallery links.
