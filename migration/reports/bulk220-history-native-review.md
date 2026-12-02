# BULK220 - User History native default list and BULK219 regression review

- **Changed**: One Admin adapter, `src/app/admin/user-history-data/route.ts`.
- **Native default list**: `bulk182Users(..., 'server-side')` with the signed Admin cookie; maps `step -> steps`, `state_name -> state_data`, `city_name -> city_data` only for the native path.
- **Still legacy**: requests with `mail_type` or `sortBy=steps`; the native SQL handler does not yet implement those exact filters/sorting.
- **Seven regression candidates**: Contacts list/export, Emails list/detail, Membership Plan list/detail/export remain in BULK219 adapter and are not modified.
- **Rollback**: `SOURCEINDIA_BULK220_LEGACY_READS=1` uses existing legacy list path (requires configured/reachable legacy read service).
- **Important**: Contract tests/static checks and anonymous 401 checks do **not** prove authenticated data parity. Do not disable bridges or delete fallbacks.
- No DB modifications, destructive HTTP calls, original React edits, `npm ci`, Git worktree, ZIP, or permanent backup copies.
