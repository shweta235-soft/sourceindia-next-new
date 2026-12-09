# BULK231 — archived BULK225 candidates vs current src/

> Static classification only. `GATED_BRIDGE_REFERENCE` does not mean safe runtime, and `ROLLBACK_BRANCH_REVIEW` does not mean remote Express is being called.

## Summary
- Archived candidate lines: **43** (snapshot expected: 43)
- New remote/direct bridge scan findings: **0**
- Static high-priority blockers: **0**
- Complete route inventory match: **YES**
- Authenticated/live browser/QA write parity: **NOT VERIFIED**
- 100% native certified: **NO**

## Candidate categories
| Category | Count |
|---|---:|
| GATED_BRIDGE_REFERENCE | 15 |
| MEDIA_CONFIG_REVIEW | 1 |
| ROLLBACK_BRANCH_REVIEW | 26 |
| TEST_ONLY_REFERENCE | 1 |

## Exact candidate reconciliation
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/enquiry-data/route.ts:100` (archived line 100) — SOURCEINDIA_BULK213_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/enquiry-data/route.ts:110` (archived line 110) — SOURCEINDIA_BULK214_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/enquiry-data/route.ts:114` (archived line 114) — SOURCEINDIA_BULK215_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/enquiry-data/route.ts:119` (archived line 119) — SOURCEINDIA_BULK216_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/enquiry-data/route.ts:284` (archived line 284) — SOURCEINDIA_BULK214_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/mail-history-data/route.ts:34` (archived line 34) — SOURCEINDIA_BULK213_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/mail-history-data/route.ts:71` (archived line 71) — SOURCEINDIA_BULK213_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/management-data/route.ts:40` (archived line 40) — SOURCEINDIA_BULK213_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/management-data/route.ts:52` (archived line 52) — SOURCEINDIA_BULK214_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/management-data/route.ts:54` (archived line 54) — SOURCEINDIA_BULK216_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/management-data/route.ts:55` (archived line 55) — SOURCEINDIA_BULK216_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/member-data/route.ts:80` (archived line 80) — SOURCEINDIA_BULK214_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/menu-data/route.ts:30` (archived line 30) — SOURCEINDIA_BULK215_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/menu-data/route.ts:31` (archived line 31) — SOURCEINDIA_BULK213_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/menu-data/route.ts:51` (archived line 51) — SOURCEINDIA_BULK213_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/report-data/route.ts:34` (archived line 34) — SOURCEINDIA_BULK213_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/submission-data/route.ts:45` (archived line 45) — SOURCEINDIA_BULK217_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/submission-data/route.ts:47` (archived line 47) — SOURCEINDIA_BULK218_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/submission-data/route.ts:63` (archived line 63) — SOURCEINDIA_BULK217_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/submission-data/route.ts:65` (archived line 65) — SOURCEINDIA_BULK218_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/support-data/route.ts:37` (archived line 37) — SOURCEINDIA_BULK217_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/user-history-data/route.ts:46` (archived line 46) — SOURCEINDIA_BULK220_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/user-history-data/route.ts:51` (archived line 51) — SOURCEINDIA_BULK217_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/user-history-data/route.ts:64` (archived line 64) — SOURCEINDIA_BULK217_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [ROLLBACK_BRANCH_REVIEW] `src/app/admin/user-history-data/route.ts:66` (archived line 66) — SOURCEINDIA_BULK220_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [GATED_BRIDGE_REFERENCE] `src/app/v2/api/[...legacy]/route.ts:6` (archived line 6) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/app/v2/api/[...legacy]/route.ts:9` (archived line 9) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/app/v2/api/[...legacy]/route.ts:14` (archived line 14) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [TEST_ONLY_REFERENCE] `src/lib/accountSession.test.mjs:17` (archived line 17) — Test example URL; not an executable runtime endpoint
- [MEDIA_CONFIG_REVIEW] `src/lib/asset.ts:7` (archived line 7) — Remote asset base may still be intentional for historical media; verify URLs and deployment
- [GATED_BRIDGE_REFERENCE] `src/lib/localBulk121TicketWriteBridge.ts:8` (archived line 8) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localBulk121TicketWriteBridge.ts:11` (archived line 11) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localBulk121TicketWriteBridge.ts:15` (archived line 15) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localBulk121TicketWriteBridge.ts:18` (archived line 18) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localBulk121TicketWriteBridge.ts:21` (archived line 21) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localBulk121TicketWriteBridge.ts:27` (archived line 27) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [ROLLBACK_BRANCH_REVIEW] `src/lib/localBulk219AdminReads.ts:22` (archived line 22) — SOURCEINDIA_BULK219_LEGACY_READS still present; inspect action routing and runtime behavior (does not prove remote fetch)
- [GATED_BRIDGE_REFERENCE] `src/lib/localLegacyExpressBridge.ts:36` (archived line 36) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localLegacyExpressBridge.ts:73` (archived line 73) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localLegacyExpressBridge.ts:75` (archived line 75) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localLegacyExpressBridge.ts:81` (archived line 81) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localLegacyExpressBridge.ts:84` (archived line 84) — Explicit opt-in guard present; verify flag remains OFF in runtime
- [GATED_BRIDGE_REFERENCE] `src/lib/localLegacyExpressBridge.ts:88` (archived line 88) — Explicit opt-in guard present; verify flag remains OFF in runtime

## New source-scan findings
- None matched the targeted remote/bridge patterns (not a proof of complete runtime coverage).

## Static blockers
- No definitive static blocker detected by these patterns. Runtime acceptance still mandatory.

## Required exact live routes (safe GET only)
- `GET /v2/api/categories/category-item?is_delete=0&status=1&is_home=0&limit=50` — expect 200 JSON category array
- `GET /v2/api/products/companies?status=1&is_seller=1` — expect 200 companies/total JSON
- `GET /v2/api/products/companies?status=1&is_seller=0` — expect 200 companies/total JSON
- `GET /v2/api/products/companies?status=1&is_trading=1` — expect 200 companies/total JSON
- `GET /v2/api/__bulk225_unregistered_safe_probe__` — expect 404 with disabled bridge marker

## Acceptance still required
- Run BULK230 real browser acceptance and inspect rendered categories, company lists, buyer/trading filters.
- Verify authenticated buyer/seller/Admin reads, exports, counts and role permissions.
- Test authorized writes and uploads only against approved isolated QA DB/storage.
- Verify `src/lib/asset.ts` media resolution without relying on a running Express server.
- Keep `SOURCEINDIA_LEGACY_BRIDGE_ENABLED` unset/disabled throughout acceptance.
