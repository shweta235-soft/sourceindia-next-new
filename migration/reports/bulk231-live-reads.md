# BULK231 — public baseline and bridge-off HTTP

- Results: PASS=5, FAIL=0, TOTAL=5
- Requests: safe anonymous GET only; no account credentials, writes or Express
- Browser rendering, authenticated data, uploads and QA writes: NOT VERIFIED

- PASS `GET /v2/api/categories/category-item?is_delete=0&status=1&is_home=0&limit=50`: categories=15
- PASS `GET /v2/api/products/companies?status=1&is_seller=1`: total=391; page=20
- PASS `GET /v2/api/products/companies?status=1&is_seller=0`: total=179; page=20
- PASS `GET /v2/api/products/companies?status=1&is_trading=1`: total=51; page=20
- PASS `GET /v2/api/__bulk225_unregistered_safe_probe__`: disabled header verified
