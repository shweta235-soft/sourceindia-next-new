# BULK234 — Cookie-scoped Admin dashboard native requests

Verified source cause: `si_admin_session` cookie is HttpOnly with Path `/admin`, but the client Dashboard calls `/v2/api/*`. Browsers do not send the cookie to those paths. A manual curl with Cookie header is not equivalent.

The Dashboard and Seller pages are client components, not SSR data fetches. This fix keeps the Admin cookie Path=/admin, adds a strict signed `/admin/dashboard-native-data` GET adapter, and connects the count/chart clients to it. `src/lib/api.ts`, public APIs, Express bridge, database and React source are untouched. Seller list stays on `/admin/member-data`, with explicit same-origin cookie credentials.

## Acceptance

- Anonymous gateway and two Seller list GETs must remain 401.
- Signed 9 count GETs, 3 chart GETs, 1 chart-overall GET, and 2 exact initial Seller/Inactive Seller GETs must return 200 with matching JSON shapes.
- `src/proxy.ts` passes this one path to its own signed API guard so unauthenticated calls get JSON 401, not an HTML login redirect.
- `npm run build` must PASS.
- Actual charts still depend on the amCharts library loading from its configured CDN. If JSON requests pass but charts still display an error, investigate the chart library separately; do not widen the session cookie.

Authenticated results are not collected or saved to reports, only statuses printed locally.