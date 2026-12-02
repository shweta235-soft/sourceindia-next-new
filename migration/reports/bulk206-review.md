# BULK206: Item Subcategory + Keywords

Structural exports: 12/12
Read operations: 7
Write operations deferred: 5

All methods remain subject to behavioral, auth, schema and parity tests.

- PATCH `/v2/api/item_sub_category/:id/delete_status`: native export present; parity unverified
- PATCH `/v2/api/item_sub_category/:id/status`: native export present; parity unverified
- GET `/v2/api/item_sub_category/by-category-subcategory-itemcategory-all/:category_id/:subcategory_id/:item_category_id`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- GET `/v2/api/item_sub_category/by-category-subcategory-itemcategory/:category_id/:subcategory_id/:item_category_id`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- POST `/v2/api/item_sub_category/by-selected-category-subcategory-itemcategory`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- GET `/v2/api/item_sub_category/count`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- DELETE `/v2/api/item_sub_category/delete-selected`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- GET `/v2/api/item_sub_category/product-bar-graph`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- GET `/v2/api/item_sub_category/server-side`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- GET `/v2/api/item_sub_category/sourcing-interest-bar-graph`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- POST `/v2/api/keywords/`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)
- GET `/v2/api/keywords/`: native export present; parity unverified (static signals: HELPER_HAS_POSSIBLE_501_OTHER_OPERATION)

BULK207 is determined exclusively from BULK203 audit.
No DB/schema/data, React, or existing native handler edited.
