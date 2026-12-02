# BULK200 — Exhaustive 516-route remediation worklist

Generated: 2026-12-02T07:23:16.819Z

Original Express registrations reviewed: **516 / 516**
Routes with review signals: **83**
Routes with direct handler placeholder text: **0**
Routes with direct bridge references: **0**
Routes with indirect placeholder hints: **77**
Frontend source files with possible legacy/remote references: **18**
Backend files with possible 501/incomplete/proxy markers: **29**
Prioritized review batches (up to 12 routes each): **11**

All findings are *static source signals*, not proof of reachable HTTP 501 or behavior mismatch.
Behavioral parity remains unverified until safe Express-vs-Next comparison and isolated QA tests.
Previously converted modules are excluded from automatic changes; exclusion-listed modules are REVIEW ONLY.

## Prioritized batches (max 12 operations each)

### REVIEW-001: buyers (6 operations)

- POST `/v2/api/buyers/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/buyers/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/buyers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/buyers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/buyers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/buyers/:id/delete_status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-002: categories (12 operations)

- GET `/v2/api/categories/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/categories/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/categories/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/category-item` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/categories/delete-selected` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/item-category` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/items` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/master` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/product-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/product-categories` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/seller-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/sub-category-item` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-003: categories (1 operations)

- GET `/v2/api/categories/sub-items` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-004: item_sub_category (12 operations)

- POST `/v2/api/item_sub_category/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/item_sub_category/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/item_sub_category/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/item_sub_category/:id/delete_status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/item_sub_category/:id/status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/by-category-subcategory-itemcategory-all/:category_id/:subcategory_id/:item_category_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/by-category-subcategory-itemcategory/:category_id/:subcategory_id/:item_category_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/item_sub_category/by-selected-category-subcategory-itemcategory` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/count` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/item_sub_category/delete-selected` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-005: item_sub_category (3 operations)

- GET `/v2/api/item_sub_category/product-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/server-side` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/sourcing-interest-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-006: keywords (12 operations)

- POST `/v2/api/keywords/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/keywords/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/keywords/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/keywords/:id/status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/by-category-subcategory-itemcategory-all/:category_id/:subcategory_id/:item_category_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/by-category-subcategory-itemcategory/:category_id/:subcategory_id/:item_category_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/keywords/by-selected-category-subcategory-itemcategory` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/by-subcategory/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/count` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/keywords/delete-selected` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-007: keywords (4 operations)

- POST `/v2/api/keywords/import` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/product-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/server-side` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/sourcing-interest-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-008: sellers (12 operations)

- POST `/v2/api/sellers/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/sellers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/sellers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/sellers/:id/account_status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/sellers/:id/delete_status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/chart` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/get-email-template` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/sellers/messages` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/seller-categories` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/seller-message/:user_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-009: sellers (4 operations)

- GET `/v2/api/sellers/seller-subcategories` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/seller-subcategories-by-user` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/sellers/send-mail` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/trends` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-010: EXCLUDED:tickets (11 operations)

- POST `/v2/api/tickets/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/tickets/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/tickets/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/tickets/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/tickets/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/tickets/:id/status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/tickets/send-otp` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/tickets/store-support-ticket-reply` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/tickets/store-ticket` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/tickets/track-ticket` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/tickets/verify-otp` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### REVIEW-011: location (6 operations)

- GET `/v2/api/location/cities` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/cities/:state_id` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/countries` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/pincode/:pin` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/states` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/states/:country_id` — INDIRECT_POSSIBLE_REMOTE_PROXY

## Frontend cutover candidates (do not switch automatically)

- `src/app/admin/circular-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/enquiry-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/home-settings-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/mail-history-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/management-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/member-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/menu-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/report-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/site-settings-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/submission-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/support-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/user-activity-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/user-history-data/route.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/lib/adminSession.ts` — HARDCODED_SOURCEINDIA_URL
- `src/lib/api.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/lib/asset.ts` — LEGACY_OR_REMOTE_ENV_URL
- `src/lib/localBulk121TicketWriteBridge.ts` — LEGACY_BRIDGE_IMPORT
- `src/lib/localLegacyExpressBridge.ts` — LEGACY_BRIDGE_IMPORT

## Source-file follow-up (not automatic proof of broken routes)

- `src/app/api/account/change-password/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/account/enquiries/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/account/enquiry-directory/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/account/lead-inbox/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/account/products/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/account/session/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/account/sourcing-interest/route.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT, REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/admin-session/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/site-settings/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/api/support/track/route.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/app/v2/api/[...legacy]/route.ts` — LEGACY_BRIDGE_FALLBACK_REFERENCE
- `src/lib/accountSession.test.mjs` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/lib/api.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/lib/asset.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/lib/localBulk104Admin.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT, POSSIBLE_INCOMPLETE_HANDLER_SOURCE_TEXT
- `src/lib/localBulk107Writes.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT, POSSIBLE_INCOMPLETE_HANDLER_SOURCE_TEXT
- `src/lib/localBulk115Location.ts` — REMOTE_API_DEPENDENCY_REFERENCE
- `src/lib/localBulk121TicketWriteBridge.ts` — LEGACY_BRIDGE_FALLBACK_REFERENCE
- `src/lib/localBulk122TicketNative.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT
- `src/lib/localBulk161ItemSubcategory.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT
- `src/lib/localBulk163Keywords.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT
- `src/lib/localBulk164Keywords.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT
- `src/lib/localBulk169BuyersWrites.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT
- `src/lib/localBulk170SellerCreate.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT
- `src/lib/localBulk171Sellers.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT, POSSIBLE_INCOMPLETE_HANDLER_SOURCE_TEXT
- `src/lib/localBulk172SellerMail.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT, POSSIBLE_INCOMPLETE_HANDLER_SOURCE_TEXT
- `src/lib/localBulk175Categories.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT, POSSIBLE_INCOMPLETE_HANDLER_SOURCE_TEXT
- `src/lib/localBulk176CategoriesWrites.ts` — 501_OR_PLACEHOLDER_SOURCE_TEXT, POSSIBLE_INCOMPLETE_HANDLER_SOURCE_TEXT
- `src/lib/localLegacyExpressBridge.ts` — LEGACY_BRIDGE_FALLBACK_REFERENCE

## Native-only cutover gates

1. Remove confirmed runtime 501 and legacy bridges with source-level proof per route.
2. Run authenticated read comparisons against isolated equal database snapshots.
3. Verify write routes, uploads, OTP and email only in disposable QA using explicit credentials and local sinks.
4. Audit frontend call sites and API base selection; switch one module at a time to same-origin /v2/api or /api/local.
5. Re-run next build, contract tests, network smoke and final master report before removing catch-all legacy bridge.

JSON source: `migration/reports/bulk200-remediation-worklist.json`
