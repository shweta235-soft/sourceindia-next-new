# BULK223 — Shared API, Admin Session and Ticket Tracking Native Cutover

Scope:
- `src/app/api/admin-session/route.ts`: dispatch to **native BULK196 admin login** directly. Preserve same-origin request checks, signed session cookie, validated JWT expiry, POST and DELETE behavior.
- `src/app/api/site-settings/route.ts`: dispatch to **native BULK136 public front-site settings**. Preserve strict public field allowlists; never return private SMTP/SMS credentials.
- `src/app/api/support/track/route.ts`: replace the remote POST+GET chain with a **bound, read-only native DB query** using both ticket number and matching email. Replies and related tickets are scoped to the verified ticket/email; never return a tracking token. Production ticket tracking response parity requires authorized real-data checks, including legacy ticket-number formats and attachments.
- `src/lib/api.ts`: browser fixed same-origin `/v2/api`; server API requires explicit `SOURCEINDIA_NEXT_ORIGIN`, an absolute, credential-free URL for the running **Next.js** service. Remove legacy Express fallback.
- `src/proxy.ts`: preserve signed Admin boundary; any unauthenticated `/admin/api/*` path gets JSON 401 rather than HTML redirect.

## Runtime configuration

For local Next.js dev on port 3000, set `SOURCEINDIA_NEXT_ORIGIN=http://127.0.0.1:3000` in `.env.local` (or PowerShell process environment before `npm run dev`). **Do not** point this variable to Express/port 5000. Production must use its actual, reachable HTTPS Next.js origin. The installer does not modify `.env.local`.

## Safety and verification

- No temporary Git worktree, no `npm ci`, no React read-only source changes, no migrations/schema changes, no authorized DB writes, no uploads/emails.
- In-tree native route preflight, unique patch anchors, in-memory source rollback, and idempotent application.
- Contract tests and read-only static wiring verifier; safe anonymous HTTP probes only.
- **Not verified:** successful admin login through a real DB, real ticket read parity, attachments/legacy ticket IDs, authenticated user flow, production DB integration, all old `src/app/admin/*-data` fallbacks, catch-all Express bridge. Those remain BULK224–BULK225 closeout gates.
- Ticket tracking is an authenticated-by-knowledge endpoint (ticket number plus email). Production deployment should add shared/distributed rate limiting and verify old Express's access controls and reply filtering before final cutover certification.
