# BULK226 — Public categories + company/buyer/trading list native GET fixes

- Root cause 1: CategoriesPage previously sent `limit=undefined`, rejected by native numeric pagination.
- Root cause 2: CompanyListingFilter sends `status=1`; the native `bulk116CompanyList` allowlist omitted the `status` key.
- Correction: remove malformed client limit; allow only `status=1` for public company queries. Deny other statuses.
- Scope: src/components/public/CategoriesPage.tsx and src/lib/localBulk116ProductsContracts.mjs.
- Inspected but unchanged: src/lib/api.ts, page.tsx for all four routes, category-item and products/companies native routes.
- This does not relax public visibility predicates, change schemas, call Express, or run writes.
- Local contract tests: node --test scripts/bulk226-contract.test.mjs
- Static checks: node scripts/compare-bulk226-readonly.mjs
- Live read-only checks (with Next.js running): node scripts/check-bulk226-http.mjs
- Required for functional confirmation: four HTTP 200 JSON response shapes and populated data if the local DB has matching records.
- If HTTP returns 503: verify local DB configuration/connectivity or native SQL schema, not the legacy Express bridge.
