# BULK232 — authenticated Admin two-action repair

Scope: `GET /admin/report-data?action=options&source=countries` and `GET /admin/site-settings-data`.

## Source changes
- `src/lib/adminReports.ts`: allowlist `countries` and map it to native `location/countries`, projecting only `id` / `name`.
- `src/lib/localBulk136Settings.ts`: add signed-Admin-only read of `site_settings`, independently verifying `si_admin_session` and returning private, no-store responses. `getSite()` still requires the original private bearer on the public V2 API route. No writes.
- `src/app/admin/site-settings-data/route.ts`: when a private server token is not configured, use the signed-Admin-only read instead of invoking the bearer-only native endpoint. Preserve the explicit private-token path and existing UI field shaping.

## Acceptance
- Contract tests and static checks on source only are not authenticated DB parity.
- Run `npm run build`, and then rerun BULK232 `-RunAuthenticated` with the short-lived local Admin cookie. Expected `countries` and `site-settings` to return 200 with valid JSON shapes.
- If settings still fail, investigate local DB access and `site_settings` / `upload_images` tables, without exposing secret values or enabling Express.
- The public `/v2/api/settings/site` endpoint must remain bearer protected.
- No original React edits, no DB schema/data modification, no authorized writes and no legacy bridge change.