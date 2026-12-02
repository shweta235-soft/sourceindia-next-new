# BULK217 — Native Admin GET Cutover (Support, Submissions, User History, Site Settings)

Scope: eight Admin GET actions. Three Admin route files receive targeted native read dispatches; Site Settings already uses a private token-gated native handler and remains unchanged.

| Admin action | Treatment |
|---|---|
| Support tickets grid | Native `ticketGrid`, scoped to signed Admin session and ticket-category roles |
| Support ticket detail | Native `ticketDetail`, signed Admin session and category scope |
| Support ticket categories grid | Native `getCategoryGrid`; categories option/export read uses `getCategories` |
| Registrations paginated grid | Native `registrationsServerSide` |
| Registrations export | Legacy retained: native list lacks `is_delete`, so a deleted/non-deleted selection cannot safely be reconstructed |
| User History grid | Legacy retained: native server-side projection lacks nested `state_data` and `city_data` fields expected by UI |
| User History export | Native `bulk182Users` `all_users`, preserving mapped export fields and signed Admin session |
| Site Settings | Existing private-token native `getSite` path preserved; without configured token, existing compatibility path remains |

`SOURCEINDIA_BULK217_LEGACY_READS=1` forces the touched native paths back to their pre-existing compatibility calls, if legacy backend remains reachable. Default native requests never forward credentials to external services. Neither legacy bridge nor asset code is touched.

**Limits:** Contract tests and anonymous HTTP 401 responses do not establish authenticated live response parity. No writes, DB migration, SMTP, images/uploads or original React changes. Run `npm run build` locally and test authenticated admin pages before switching off legacy fallbacks.
