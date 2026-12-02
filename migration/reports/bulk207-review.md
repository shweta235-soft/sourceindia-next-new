# BULK207: audited 12-route method/path review

Native exports: 12/12
GET methods: 6
Write methods deferred: 6
Approved safe GET probes: 6

- GET `/v2/api/keywords/:id` (keywords) — export present, behavioral parity unverified
- PUT `/v2/api/keywords/:id` (keywords) — export present, behavioral parity unverified
- DELETE `/v2/api/keywords/:id` (keywords) — export present, behavioral parity unverified
- PATCH `/v2/api/keywords/:id/status` (keywords) — export present, behavioral parity unverified
- GET `/v2/api/keywords/by-category-subcategory-itemcategory-all/:category_id/:subcategory_id/:item_category_id` (keywords) — export present, behavioral parity unverified
- GET `/v2/api/keywords/by-category-subcategory-itemcategory/:category_id/:subcategory_id/:item_category_id` (keywords) — export present, behavioral parity unverified
- POST `/v2/api/keywords/by-selected-category-subcategory-itemcategory` (keywords) — export present, behavioral parity unverified
- GET `/v2/api/keywords/by-subcategory/:id` (keywords) — export present, behavioral parity unverified
- GET `/v2/api/keywords/count` (keywords) — export present, behavioral parity unverified
- DELETE `/v2/api/keywords/delete-selected` (keywords) — export present, behavioral parity unverified
- POST `/v2/api/keywords/import` (keywords) — export present, behavioral parity unverified
- GET `/v2/api/keywords/product-bar-graph` (keywords) — export present, behavioral parity unverified

**Safety:** No original React, schema, data, API helper, or write endpoint changed. Existing QA write gates retained.
GET /keywords/all is not considered safe because the original operation may synchronize data. Do not probe it without isolated QA.
This is a coverage review, not proof of 516/516 behavioral parity.

Next batch: BULK208
- GET `/v2/api/keywords/server-side`
- GET `/v2/api/keywords/sourcing-interest-bar-graph`
- POST `/v2/api/sellers/`
- GET `/v2/api/sellers/`
- GET `/v2/api/sellers/:id`
- PUT `/v2/api/sellers/:id`
- DELETE `/v2/api/sellers/:id`
- PATCH `/v2/api/sellers/:id/account_status`
- PATCH `/v2/api/sellers/:id/delete_status`
- GET `/v2/api/sellers/chart`
- GET `/v2/api/sellers/get-email-template`
- POST `/v2/api/sellers/messages`
