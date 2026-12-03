# BULK227 — Public Listing Filters: Native Options and Core Status

Scope: 8 dependent filter endpoints referenced by CompanyListingFilter.tsx.

- Fixed: core_activities GET with explicit status=1 now adds a bound SQL condition, alongside is_delete; requests without status retain the original response scope.
- Inspected: native category, states, sourcing-interest, item-category, sub-category POST (read-only SELECT), activity and item-type handlers.
- Verified static native handler presence via local route file checks; Express bridge remains default-deny.
- Important outstanding functional blocker: buyer/trading company search selection with item_category, item_subcategory, or interest_sub_categories is still intentionally rejected by bulk116CompanyList, pending relationship and permission parity. This installer does NOT guess those relationships or broaden private company access.
- Dynamic endpoint integration uses actual IDs from native dropdown GETs; missing data yields SKIP rather than fabricated IDs.
- Run: node --test scripts/bulk227-contract.test.mjs ; node scripts/check-bulk227-http.mjs ; node scripts/compare-bulk227-readonly.mjs ; npm run build.
- Passing static tests is not full browser/filter/DB parity.
