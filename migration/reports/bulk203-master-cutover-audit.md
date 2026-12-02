# BULK203: 516-route native cutover audit

Original Express routes: **516**
Candidate operations (static, NOT confirmed broken): **72**
Excluded-module review-only operations: **11**
Frontend possible remote/legacy URL files: **18**
Backend flagged files: **29**

No HTTP requests, DB writes, OTP, upload or SMTP operations performed.

## BULK204+ review/fix batches

### BULK204 (12 operations)

- POST `/v2/api/buyers/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/buyers/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/buyers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/buyers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/buyers/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/buyers/:id/delete_status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/categories/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/categories/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/category-item` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/categories/delete-selected` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/item-category` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### BULK205 (12 operations)

- GET `/v2/api/categories/items` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/master` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/product-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/product-categories` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/seller-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/sub-category-item` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/categories/sub-items` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/item_sub_category/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PUT `/v2/api/item_sub_category/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/item_sub_category/:id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### BULK206 (12 operations)

- PATCH `/v2/api/item_sub_category/:id/delete_status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- PATCH `/v2/api/item_sub_category/:id/status` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/by-category-subcategory-itemcategory-all/:category_id/:subcategory_id/:item_category_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/by-category-subcategory-itemcategory/:category_id/:subcategory_id/:item_category_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/item_sub_category/by-selected-category-subcategory-itemcategory` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/count` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- DELETE `/v2/api/item_sub_category/delete-selected` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/product-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/server-side` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/item_sub_category/sourcing-interest-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/keywords/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### BULK207 (12 operations)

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
- POST `/v2/api/keywords/import` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/product-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER

### BULK208 (12 operations)

- GET `/v2/api/keywords/server-side` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/keywords/sourcing-interest-bar-graph` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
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

### BULK209 (12 operations)

- GET `/v2/api/sellers/seller-categories` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/seller-message/:user_id` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/seller-subcategories` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/seller-subcategories-by-user` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- POST `/v2/api/sellers/send-mail` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/sellers/trends` — INDIRECT_POSSIBLE_501_OR_PLACEHOLDER
- GET `/v2/api/location/cities` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/cities/:state_id` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/countries` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/pincode/:pin` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/states` — INDIRECT_POSSIBLE_REMOTE_PROXY
- GET `/v2/api/location/states/:country_id` — INDIRECT_POSSIBLE_REMOTE_PROXY

## Excluded modules: review only

- POST `/v2/api/tickets/`
- POST `/v2/api/tickets/send-otp`
- POST `/v2/api/tickets/verify-otp`
- POST `/v2/api/tickets/store-ticket`
- POST `/v2/api/tickets/track-ticket`
- POST `/v2/api/tickets/store-support-ticket-reply`
- GET `/v2/api/tickets/`
- GET `/v2/api/tickets/:id`
- PUT `/v2/api/tickets/:id`
- DELETE `/v2/api/tickets/:id`
- PATCH `/v2/api/tickets/:id/status`

## Frontend dependency candidates

- `src/app/admin/circular-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/enquiry-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/home-settings-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/mail-history-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/management-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/member-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/menu-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/report-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/site-settings-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/submission-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/support-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/user-activity-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/app/admin/user-history-data/route.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/lib/adminSession.ts`: HARDCODED_SOURCEINDIA_URL
- `src/lib/api.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/lib/asset.ts`: LEGACY_OR_REMOTE_ENV_URL
- `src/lib/localBulk121TicketWriteBridge.ts`: LEGACY_BRIDGE_IMPORT
- `src/lib/localLegacyExpressBridge.ts`: LEGACY_BRIDGE_IMPORT

## Cutover gates

1. Confirm 501/auth flags via source review and authorized read-only HTTP comparisons.
2. Fix and test native methods in full 10–12-operation batches; keep original DB and React immutable.
3. In isolated QA, validate writes, OTP, emails, images, and data contract equivalence.
4. Migrate frontend legacy URL candidates to same-origin native Next.js and verify all screens.
5. Disable legacy Express catch-all bridge only when zero required frontend calls depend on it, with rollback plan.

**Not a 516/516 behavioral parity claim.**
