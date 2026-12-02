# BULK204 Buyers + Categories: 12-operation review

Changes: native Categories `category-item?is_home=1` filter; `item-category` already nested correctly and preserved.

Buyers methods and Categories PUT/DELETE remain unchanged; QA write verification deferred.

- POST /v2/api/buyers/ — PRESERVED_PENDING_AUTHENTICATED_PARITY
- GET /v2/api/buyers/ — PRESERVED_PENDING_AUTHENTICATED_PARITY
- GET /v2/api/buyers/:id — PRESERVED_PENDING_AUTHENTICATED_PARITY
- PUT /v2/api/buyers/:id — PRESERVED_PENDING_AUTHENTICATED_PARITY
- DELETE /v2/api/buyers/:id — PRESERVED_PENDING_AUTHENTICATED_PARITY
- PATCH /v2/api/buyers/:id/delete_status — PRESERVED_PENDING_AUTHENTICATED_PARITY
- GET /v2/api/categories/:id — PRESERVED_PENDING_AUTHENTICATED_PARITY
- PUT /v2/api/categories/:id — PRESERVED_PENDING_AUTHENTICATED_PARITY
- DELETE /v2/api/categories/:id — PRESERVED_PENDING_AUTHENTICATED_PARITY
- GET /v2/api/categories/category-item — TARGETED_NATIVE_READ_FIX
- DELETE /v2/api/categories/delete-selected — PRESERVED_PENDING_AUTHENTICATED_PARITY
- GET /v2/api/categories/item-category — PRESERVED_PENDING_AUTHENTICATED_PARITY

No HTTP, DB writes, emails, file uploads or original React edits.

**Next**: BULK205 from latest BULK203 batch list (do not invent an order).
