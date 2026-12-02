# BULK202 Buyers read review

Routes: GET /v2/api/buyers/, GET /v2/api/buyers/:id

- No write methods changed.
- List: is_seller=0, id ascending, read-only chunked snapshot; explicit 413 above 25000.
- Detail: user id, company columns, locations, image filename lookups, linked activity and membership names.
- Credentials intentionally omitted.
- **0/2 behavioral parity verified:** run authorized localhost comparison separately.
- Category association and complete legacy model field parity still require QA review.
