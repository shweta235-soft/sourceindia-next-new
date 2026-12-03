# BULK228 — Buyer and Trading Company Filter Compatibility

## Routes

- GET /v2/api/products/companies?status=1&is_seller=0&item_category=<native id>
- GET /v2/api/products/companies?status=1&is_seller=0&item_subcategory=<native id>
- GET /v2/api/products/companies?status=1&is_trading=1&interest_sub_categories=<native id>

## Source evidence

- buyer_sourcing_interests.user_id / item_category_id / item_subcategory_id: referenced by localBulk157ItemCategory.ts
- buyerinterests.buyer_id / activity_id: referenced by localBulk144InterestSubcategories.ts
- Existing company query spec restricts ci.is_delete, approved active users and binds all query values.
- Buyer category and item-type filters use one same-row EXISTS against buyer_sourcing_interests.
- Trading interest filter uses buyerinterests joined to approved active trading users.
- Trading mode sidebar now exposes Sourcing Interest; Seller and Buyer filter visibility retained.

## Guardrails

- No SQL interpolated identifiers from query parameters; IDs pass numeric CSV validation + bound placeholders.
- No database writes, schema edits, Express bridge use, QA writes, uploads or changes to original React.
- A 200 with total=0 confirms valid SQL/response but does NOT prove matching data or original React parity.
- Live HTTP probes derive IDs from native dropdowns; SKIP if no valid IDs instead of fabricating.
- Authenticated parity, browser selection behavior and original React comparison still require verification.

Commands: node --test scripts/bulk228-contract.test.mjs ; node scripts/check-bulk228-http.mjs ; node scripts/compare-bulk228-readonly.mjs ; npm run build.
