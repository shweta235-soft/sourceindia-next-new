# BULK233 V6 - Admin browser route-group correction

This is an audit-only repair; no src/ edits or database changes.
The Next.js filesystem path `src/app/admin/(protected)/sellers/page.tsx` navigates as `/admin/sellers`, not `/admin/(protected)/sellers`.
The checker now discovers page.tsx, page.ts, page.jsx and page.js and excludes dynamic routes without a known safe ID.
It records document HTTP statuses and rejects unexpected path/redirect, 404 DOM, and failing native GETs.
A no-API-on-load page remains REVIEW, not falsely PASS; filters/modals and authorized writes still require separate acceptance.
The V5 browser startup and default-deny legacy bridge are unchanged.