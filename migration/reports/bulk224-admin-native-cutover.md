# BULK224 Admin native GET fallback removal

- Files audited: 11
- Native GET routes registered in dispatcher: 197 (explicit GET only; excludes legacy catch-all)
- Remote read calls replaced: 11
- All 11 Admin signed-session guards preserved
- Missing sampled native routes: none
- No original React, DB schema/data, or bridge mutation

| Adapter | Status | Remote fetch replaced |
|---|---|---:|
| src/app/admin/circular-data/route.ts | native-dispatch | 1 |
| src/app/admin/enquiry-data/route.ts | native-dispatch | 1 |
| src/app/admin/mail-history-data/route.ts | native-dispatch | 1 |
| src/app/admin/management-data/route.ts | native-dispatch | 1 |
| src/app/admin/member-data/route.ts | native-dispatch | 1 |
| src/app/admin/menu-data/route.ts | native-dispatch | 1 |
| src/app/admin/report-data/route.ts | native-dispatch | 1 |
| src/app/admin/site-settings-data/route.ts | native-dispatch | 1 |
| src/app/admin/submission-data/route.ts | native-dispatch | 1 |
| src/app/admin/support-data/route.ts | native-dispatch | 1 |
| src/app/admin/user-history-data/route.ts | native-dispatch | 1 |

## Not yet certified

- Native GET dispatcher returns 503 for unregistered paths. This is intentional and must be tested with signed Admin sessions before bridge shutdown.
- Handlers may independently require scoped bearer permissions; this installer does not forge or bypass credentials.
- Old BULK rollback flags might still exist as code branches but cannot call the remote Express URL through these Admin adapters.
- Authenticated data, exports, report filters, ticket tracking and production DB integration are not verified by anonymous 401 or static tests.
- BULK225 bridge default-deny remains blocked until all authorized Admin and Public scenarios pass.
