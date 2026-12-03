# BULK225 source closeout audit

## Static inventory
- Files scanned: 1307
- Native explicit v2 API route files: 421
- Legacy/config/rollback candidate lines: 43
- Complete source scan: YES
- Certified 100% native: **NO — authenticated route coverage, writes, media and role parity are not verified**

## Candidate references (inspect in context; comments/flags/test strings are not active network calls)
- src/app/admin/enquiry-data/route.ts:100 [old-rollback-flag] if (request.nextUrl.searchParams.get("action") === "counts" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {
- src/app/admin/enquiry-data/route.ts:110 [old-rollback-flag] request.nextUrl.searchParams.get("view") === "dashboard" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";
- src/app/admin/enquiry-data/route.ts:114 [old-rollback-flag] process.env.SOURCEINDIA_BULK215_LEGACY_READS !== "1" &&
- src/app/admin/enquiry-data/route.ts:119 [old-rollback-flag] process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";
- src/app/admin/enquiry-data/route.ts:284 [old-rollback-flag] if (dashboard && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {
- src/app/admin/mail-history-data/route.ts:34 [old-rollback-flag] if (!base && process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1") return json({ message: "The mail history API is not configured." }, 503);
- src/app/admin/mail-history-data/route.ts:71 [old-rollback-flag] const response = process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1"
- src/app/admin/management-data/route.ts:40 [old-rollback-flag] if (kind === "sub_admin" && action === "options" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {
- src/app/admin/management-data/route.ts:52 [old-rollback-flag] const bulk214Roles = kind === "roles" && action === "list" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";
- src/app/admin/management-data/route.ts:54 [old-rollback-flag] const bulk216RolesExport = kind === "roles" && action === "export" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";
- src/app/admin/management-data/route.ts:55 [old-rollback-flag] const bulk216SubAdminGrid = kind === "sub_admin" && action === "list" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";
- src/app/admin/member-data/route.ts:80 [old-rollback-flag] if (action === "detail" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {
- src/app/admin/menu-data/route.ts:30 [old-rollback-flag] process.env.SOURCEINDIA_BULK215_LEGACY_READS !== "1";
- src/app/admin/menu-data/route.ts:31 [old-rollback-flag] if (!base && !bulk215Shortcut && (request.nextUrl.searchParams.get("kind") !== "front" || process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1")) return json({ message: "The menu settings API is not configured." }, 503);
- src/app/admin/menu-data/route.ts:51 [old-rollback-flag] if (process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1" && kind === "front") {
- src/app/admin/report-data/route.ts:34 [old-rollback-flag] const nativeLocation = params.get("action") === "options" && ["states", "cities"].includes(params.get("source") ?? "") && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1";
- src/app/admin/submission-data/route.ts:45 [old-rollback-flag] else if (process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" && path.startsWith("registrations/server-side?")) {
- src/app/admin/submission-data/route.ts:47 [old-rollback-flag] } else if (path === "registrations" && process.env.SOURCEINDIA_BULK218_LEGACY_READS !== "1" &&
- src/app/admin/submission-data/route.ts:63 [old-rollback-flag] const nativeRegistrationGrid = process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" &&
- src/app/admin/submission-data/route.ts:65 [old-rollback-flag] const nativeRegistrationExport = process.env.SOURCEINDIA_BULK218_LEGACY_READS !== "1" &&
- src/app/admin/support-data/route.ts:37 [old-rollback-flag] const native = process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1";
- src/app/admin/user-history-data/route.ts:46 [old-rollback-flag] else if (process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1" &&
- src/app/admin/user-history-data/route.ts:51 [old-rollback-flag] } else if (process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" && path === "signup/all_users") {
- src/app/admin/user-history-data/route.ts:64 [old-rollback-flag] const nativeHistoryExport = action === "export" && process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1";
- src/app/admin/user-history-data/route.ts:66 [old-rollback-flag] process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1"; // BULK221 native all User History filters
- src/app/v2/api/[...legacy]/route.ts:6 [legacy/config/bridge] import { legacyExpressBridgeRequest } from '@/lib/localLegacyExpressBridge';
- src/app/v2/api/[...legacy]/route.ts:9 [legacy/config/bridge] if (process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED !== '1') {
- src/app/v2/api/[...legacy]/route.ts:14 [legacy/config/bridge] return legacyExpressBridgeRequest(request);
- src/lib/accountSession.test.mjs:17 [possible-legacy-url] assert.equal(safeAuthenticationBase('http://localhost:4000/v2/api/')?.href, 'http://localhost:4000/v2/api/');
- src/lib/asset.ts:7 [legacy/config/bridge] const api = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
- src/lib/localBulk121TicketWriteBridge.ts:8 [legacy/config/bridge] import {legacyExpressBridgeRequest} from '@/lib/localLegacyExpressBridge';
- src/lib/localBulk121TicketWriteBridge.ts:11 [legacy/config/bridge] export async function guardedLegacyTicketWrite(request:NextRequest):Promise<Response>{
- src/lib/localBulk121TicketWriteBridge.ts:15 [legacy/config/bridge] if(process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED!=='1')return noStore('Legacy compatibility is disabled by default.',403);
- src/lib/localBulk121TicketWriteBridge.ts:18 [legacy/config/bridge] // SOURCEINDIA_LEGACY_COMPAT_WRITES=1. Set these ONLY on an isolated QA database.
- src/lib/localBulk121TicketWriteBridge.ts:21 [legacy/config/bridge] if(process.env.SOURCEINDIA_LEGACY_COMPAT_WRITES!=='1')
- src/lib/localBulk121TicketWriteBridge.ts:27 [legacy/config/bridge] return legacyExpressBridgeRequest(request);
- src/lib/localBulk219AdminReads.ts:22 [old-rollback-flag] if(process.env.SOURCEINDIA_BULK219_LEGACY_READS === '1') return false;
- src/lib/localLegacyExpressBridge.ts:36 [legacy/config/bridge] const file = resolve(process.cwd(), 'legacy/sourceindia-express/compat-app.cjs');
- src/lib/localLegacyExpressBridge.ts:73 [legacy/config/bridge] export async function legacyExpressBridgeRequest(request: Request): Promise<Response> {
- src/lib/localLegacyExpressBridge.ts:75 [legacy/config/bridge] if (process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED !== '1')
- src/lib/localLegacyExpressBridge.ts:81 [legacy/config/bridge] && process.env.SOURCEINDIA_LEGACY_COMPAT_PRODUCTION !== '1')
- src/lib/localLegacyExpressBridge.ts:84 [legacy/config/bridge] if (!read && process.env.SOURCEINDIA_LEGACY_COMPAT_WRITES !== '1')
- src/lib/localLegacyExpressBridge.ts:88 [legacy/config/bridge] && process.env.SOURCEINDIA_LEGACY_COMPAT_SIDE_EFFECTFUL_GET !== '1')

## Required user-run acceptance checks
- Stop all Express processes (including port 5000); do not set SOURCEINDIA_LEGACY_BRIDGE_ENABLED.
- Run contract tests, production build and bridge-off HTTP probes.
- Verify signed Admin, Buyer and Seller grid/detail/export/filter/navigation with representative data.
- Verify public browse, enquiry, reviews, contact, settings, ticket tracking and media.
- Verify authorized QA writes, emails and uploads only against approved isolated QA DB/storage.
- Any missing handler 404/503 and any crash with Express off are blockers; do not certify migration.
