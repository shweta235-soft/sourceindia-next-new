# BULK201 Buyers: 6-route contract review

Structural evidence only; no DB writes, mail, HTTP requests or Express behavioral-parity certification.

Routes 6; wrappers 6; Express controller available; verified parity 0/6.

| Method | Express path | Wrapper | Helper | Express source |
|---|---|---|---|---|
| POST | `/v2/api/buyers/` | YES | YES | PRESENT |
| GET | `/v2/api/buyers/` | YES | YES | PRESENT |
| GET | `/v2/api/buyers/:id` | YES | YES | PRESENT |
| PUT | `/v2/api/buyers/:id` | YES | YES | PRESENT |
| DELETE | `/v2/api/buyers/:id` | YES | YES | PRESENT |
| PATCH | `/v2/api/buyers/:id/delete_status` | YES | YES | PRESENT |

## Outstanding review points
- GET buyers list is bounded to 2000, unlike original Express unbounded findAll; not silently modified.
- PUT image path implemented for QA only; authorized multipart QA behavior not exercised.
- Legacy plaintext fields deliberately redacted. No verification of live data response parity.
- DELETE remains fail-closed with related assets/company; protected data must not be hard-deleted without separate authorization.

See `migration/reports/bulk200-remediation-worklist.md` for the other review groups.
