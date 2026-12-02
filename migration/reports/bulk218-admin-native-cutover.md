# BULK218 — Remaining Admin native GET dependencies (8-action batch)

Scope: eight Admin GET action contracts; guarded, read-only, non-destructive. All existing signed Admin session and ticket-category authorization requirements are retained.

| Admin GET action | Outcome |
|---|---|
| `/admin/submission-data?kind=registrations&action=export` | New native SQL read-only export with `is_delete=?`, same known registration/location JOINs, max 25,000 rows; legacy fallback can be selected |
| `/admin/user-history-data?action=list` | Legacy retained: nested location fields and step/mail_type parity unresolved |
| `/admin/submission-data?kind=contacts` | Legacy retained: native response contract not proven |
| `/admin/submission-data?kind=emails` | Legacy retained: native response contract not proven |
| `/admin/submission-data?kind=membership_plan` | Legacy retained: native response contract not proven |
| `/admin/support-data?action=tickets&export=1` | Native ticket export with existing ticketAdminScope, category names, getStatus; bounded |
| `/admin/support-data?action=categories` | Reuse existing native `getCategories()` options |
| `/admin/support-data?action=buyers` | Native `bulk168Read(...,'list')`, signed Admin session and no password projection |

Controls: `SOURCEINDIA_BULK218_LEGACY_READS=1` opts out of BULK218's new registration export read, provided legacy backend is reachable. Support options/exports also respect the existing `SOURCEINDIA_BULK217_LEGACY_READS=1` rollback flag. No writes, migrations, image handling, bridge changes, Express calls in tests, temporary git worktrees or npm ci.

**Limit:** Static and anonymous HTTP 401 testing do not establish authenticated live/Express response parity. Validate signed Admin UI views and export results with test data before considering legacy removal.
