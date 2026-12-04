# Resend email setup (local development)

Resend is the email delivery service used for personal wedding invitations. The browser never receives the Resend API key.

## Local settings

Add these server-only variables to `.env.local`:

```env
RESEND_API_KEY=your_resend_sending_key
RESEND_FROM_EMAIL=Make My Marriage <hello@your-verified-domain.com>
APP_URL=http://localhost:3000
```

Use a Resend key with **sending** permission, preferably restricted to the verified sender domain. Do not prefix it with `NEXT_PUBLIC_`, paste it into TypeScript, or commit `.env.local`. Restart `npm run dev` after changing environment variables.

Resend’s `onboarding@resend.dev` sender is for testing. Sending to real guests requires a verified domain and a sender address on that domain. The app should use the same domain for `RESEND_FROM_EMAIL`.

## What happens when someone sends an invitation

1. A signed-in Admin or Manager saves a guest and chooses one or more wedding events. This saves the guest and event assignments in MongoDB; it does not send email.
2. Pressing **Send invitation** calls a Next.js Route Handler. The handler verifies the signed-in workspace membership and checks that the guest belongs to that wedding.
3. The server creates a random invitation token. MongoDB stores a SHA-256 hash of it, not the usable token.
4. The server-only email module initializes the Resend SDK from `RESEND_API_KEY` and calls `emails.send`. It sends one personalized message with that guest’s scoped invitation URL and selected events. Resend’s idempotency key helps prevent duplicate delivery if the same attempt is retried.
5. When a guest opens the link, the invitation page validates it and exchanges it for an `HttpOnly` cookie. The browser then removes the token from the address bar. MongoDB stores only the token’s hash; guests do not need accounts. Their replies use the scoped cookie and are checked against that guest and event assignment before MongoDB saves the RSVP.

## Code map

- `src/lib/email/resend.ts` — server-only Resend client and email template.
- `src/lib/guests/repository.ts` — guest records, event assignments, hashed access tokens, RSVP reads/writes.
- `src/app/api/workspace/[slug]/guests/route.ts` — authenticated guest list and creation endpoint.
- `src/app/api/workspace/[slug]/guests/[guestId]/send/route.ts` — authorized email send endpoint.
- `src/app/(public)/invitation/[token]/page.tsx` — personal invitation page.
- `src/app/api/public/invitation/[token]/route.ts` — scoped RSVP update endpoint.

The local application only attempts delivery when a workspace member presses **Send invitation**. No test email is automatically sent during startup.
