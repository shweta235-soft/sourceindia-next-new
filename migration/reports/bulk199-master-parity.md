# BULK199 — Master Express→Next.js parity evidence

Generated: 2026-12-02T07:23:15.130Z

Original Express registrations: **516**
Native method/path coverage: **516**
Structural gaps: **0**
Fully behavior-parity-verified by this run: **0 / 516** (not claimed)
HTTP comparisons: **NOT RUN** (default safe static mode)

## Limitations
- Method exports and compilation are not business parity.
- Dependency scans identify *possible* placeholders/proxies, not confirmed reachable failures.
- A matching anonymous GET sample is not full route parity.
- POST/PUT/PATCH/DELETE, side-effectful GETs, auth, OTP, mail, uploads and destructive flows were NOT executed.
- The original and Next processes need the same disposable read-only database snapshot for meaningful sample comparison.
- No customer records, response bodies, secrets, email addresses or tokens are stored.

## Risk categories

| Risk | Registrations |
|---|---:|
| READ_CANDIDATE_UNVERIFIED | 251 |
| DB_OR_WORKFLOW_WRITE | 142 |
| DELETE_OR_SOFT_DELETE | 62 |
| AUTH_OR_CREDENTIAL_WRITE | 32 |
| AUTHENTICATED_OR_CREDENTIAL_READ | 10 |
| UNSAFE_GET_OR_EXTERNAL_EFFECT | 7 |
| MESSAGE_OR_EMAIL_WRITE | 6 |
| UPLOAD_OR_STORAGE_WRITE | 4 |
| FILE_OR_STORAGE_GET | 2 |

## Static signals (possible only)

- Possible 501/placeholder dependency: 77 registration(s)
- Possible remote/proxy dependency: 6 registration(s)

## Priority source-level review (signals, not confirmed defects)

- POST /v2/api/buyers/: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/buyers/: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/buyers/:id: POSSIBLE_501_OR_PLACEHOLDER
- PUT /v2/api/buyers/:id: POSSIBLE_501_OR_PLACEHOLDER
- DELETE /v2/api/buyers/:id: POSSIBLE_501_OR_PLACEHOLDER
- PATCH /v2/api/buyers/:id/delete_status: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/master: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/product-categories: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/category-item: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/sub-category-item: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/item-category: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/sub-items: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/items: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/product-bar-graph: POSSIBLE_501_OR_PLACEHOLDER
- GET /v2/api/categories/seller-bar-graph: POSSIBLE_501_OR_PLACEHOLDER

## Side-effectful GETs to exclude from smoke testing

- GET /v2/api/tickets/support-ticket/track/:number
- GET /v2/api/sellers/sendmail-cron
- GET /v2/api/products/product-keyword-update
- GET /v2/api/open_enquiries/openenquiry-entry
- GET /v2/api/seller_mail_histories/track-open/:token
- GET /v2/api/users/insert-from-company
- GET /v2/api/signup/insert-from-company

## Structural gaps

No structural gaps in this scan.

## Next verification

1. Resolve unconverted paths and static placeholder/proxy flags through actual source-level inspection.
2. Compare authenticated reads against an isolated identical snapshot.
3. Test authorized writes/OTP/email/files in disposable QA DB + sink only, with transaction rollback.
4. Record per-route evidence before marking any route fully parity verified.

Complete per-route ledger: `migration/reports/bulk199-master-parity.json`
