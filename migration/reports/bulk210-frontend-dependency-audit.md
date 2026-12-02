# BULK210 Frontend Dependency Audit

10-file batch: 2 lib files + 8 admin data routes.

| File | Legacy base refs | Native refs | Status |
|---|---:|---:|---|
| `src/lib/api.ts` | 2 | 0 | Reviewed |
| `src/lib/adminSession.ts` | 0 | 0 | Reviewed |
| `src/app/admin/circular-data/route.ts` | 1 | 2 | Needs action mapping |
| `src/app/admin/enquiry-data/route.ts` | 1 | 0 | Needs action mapping |
| `src/app/admin/home-settings-data/route.ts` | 0 | 2 | Reviewed |
| `src/app/admin/mail-history-data/route.ts` | 1 | 0 | Needs action mapping |
| `src/app/admin/management-data/route.ts` | 1 | 0 | Needs action mapping |
| `src/app/admin/member-data/route.ts` | 1 | 0 | Needs action mapping |
| `src/app/admin/menu-data/route.ts` | 1 | 0 | Needs action mapping |
| `src/app/admin/report-data/route.ts` | 1 | 0 | Needs action mapping |

- src/lib/adminSession.ts is a signed local cookie helper; no network cutover is needed.
- Browser apiFetch uses /v2/api; SSR apiFetch is still compatibility-mode until SOURCEINDIA_NEXT_ORIGIN is set.
- Home settings admin adapter directly calls native getHome(), retaining admin-cookie validation and field projection.
- Other admin adapters require individual action-to-handler mapping and authenticated parity; not claimed migrated.
- Circular action=history already uses newsletterHistoriesServerSide; prior 502 needs authorized runtime diagnosis; no automatic fix claimed.
- No writes, emails, uploads or original React/database changes.

Untouched protection hashes:
- `src/lib/asset.ts`: 91b73aae042290745ae83d75a6ef6b465f610c505f02b4e17750a7cdceb06666
- `src/lib/localBulk121TicketWriteBridge.ts`: de85b2f472a867f16e2f517f554c8790b07fd44a6f1ddf159feaf7d170800e2d
- `src/lib/localLegacyExpressBridge.ts`: ee94947456dee899c93307185864b6772f1bbd786b7f17aed5abe1eb0058475c
