# BULK229 — Public Company Filter Regression

Scope: regression-only verification of six existing native `GET /v2/api/products/companies` contracts. No source-code patches, database writes, uploads, Express start, npm ci, or temporary worktree.

## Six contracts

1. `GET /v2/api/products/companies?status=1&is_seller=1`
2. `GET /v2/api/products/companies?status=1&is_seller=0`
3. `GET /v2/api/products/companies?status=1&is_trading=1`
4. `GET /v2/api/products/companies?status=1&is_seller=0&item_category=<valid_native_id>`
5. `GET /v2/api/products/companies?status=1&is_seller=0&item_subcategory=<valid_native_id>`
6. `GET /v2/api/products/companies?status=1&is_trading=1&interest_sub_categories=<valid_native_id>`

The live checker adds `is_delete=0`, `page=1`, `limit=12`, verifies response shape, totals, unique company IDs, and page two for totals over 12. IDs come from native dropdown responses; unavailable IDs are reported as SKIP, never invented. An HTTP 200 with zero records verifies request acceptance and response shape, not positive data matching or original React parity.

Additional safety checks: status=0, invalid ID and unknown query parameter must give 400; the BULK225 unmatched-route probe must return bridge-disabled 404. No authorized requests, emails, data mutations or uploads occur.

## Run

`node --test scripts/bulk229-contract.test.mjs`

`node scripts/check-bulk229-http.mjs`

`node scripts/compare-bulk229-readonly.mjs`

`npm run build`

The live checker uses `BULK229_NEXT_ORIGIN` if defined; otherwise `http://127.0.0.1:3000`.

## Acceptance limits

The installer does not alter `src/`. A successful read-only regression does not certify authenticated Seller/Buyer responses, actual filter UI selection, original React parity, or production database integration. Any FAIL or SKIP blocks a claim of complete six-contract live verification.