# BULK221 → BULK222: exact local `src/` static inventory

Generated 2026-12-02T12:38:01.476Z
Files enumerated: 1353, text/source files scanned: 1338, binary/media assets skipped: 15, bytes inspected: 4715802. Complete scan: **YES**.
Legacy/API candidates: 96 across 32 files.

## BULK221 User History contract blockers

Source evidence: local Express controller available: **YES**; mail_type condition present: **false**; steps sort mapping present: **false**. Do not infer business predicates from dropdown labels.

1. `/admin/user-history-data?action=list&mail_type=active_seller` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
2. `/admin/user-history-data?action=list&mail_type=inactive_seller` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
3. `/admin/user-history-data?action=list&mail_type=not_completed_seller` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
4. `/admin/user-history-data?action=list&mail_type=not_approve_seller` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
5. `/admin/user-history-data?action=list&mail_type=delete_seller` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
6. `/admin/user-history-data?action=list&mail_type=active_buyer` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
7. `/admin/user-history-data?action=list&mail_type=inactive_buyer` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
8. `/admin/user-history-data?action=list&mail_type=not_approve_buyer` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
9. `/admin/user-history-data?action=list&mail_type=delete_buyer` — AUTHENTICATED_PARITY_NOT_VERIFIED; Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.
10. `/admin/user-history-data?action=list&sortBy=steps` — AUTHENTICATED_PARITY_NOT_VERIFIED; Native sortBy=steps behavior and authorized response parity must be verified.

## Legacy/API references found in `src/`

- `src/app/admin/circular-data/route.ts:28` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/circular-data/route.ts:32` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/${path}\`, {`
- `src/app/admin/enquiry-data/route.ts:98` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if (request.nextUrl.searchParams.get("action") === "counts" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {`
- `src/app/admin/enquiry-data/route.ts:105` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/enquiry-data/route.ts:108` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `request.nextUrl.searchParams.get("view") === "dashboard" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";`
- `src/app/admin/enquiry-data/route.ts:112` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `process.env.SOURCEINDIA_BULK215_LEGACY_READS !== "1" &&`
- `src/app/admin/enquiry-data/route.ts:117` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";`
- `src/app/admin/enquiry-data/route.ts:123` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/${path}\`, {`
- `src/app/admin/enquiry-data/route.ts:282` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if (dashboard && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {`
- `src/app/admin/mail-history-data/route.ts:31` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/mail-history-data/route.ts:32` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if (!base && process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1") return json({ message: "The mail history API is not configured." }, 503);`
- `src/app/admin/mail-history-data/route.ts:69` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const response = process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1"`
- `src/app/admin/mail-history-data/route.ts:70` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `? await fetch(\`${base}/seller_mail_histories/${path}?${query}\`, {`
- `src/app/admin/management-data/route.ts:38` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if (kind === "sub_admin" && action === "options" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {`
- `src/app/admin/management-data/route.ts:48` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/management-data/route.ts:50` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const bulk214Roles = kind === "roles" && action === "list" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";`
- `src/app/admin/management-data/route.ts:52` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const bulk216RolesExport = kind === "roles" && action === "export" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";`
- `src/app/admin/management-data/route.ts:53` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const bulk216SubAdminGrid = kind === "sub_admin" && action === "list" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";`
- `src/app/admin/management-data/route.ts:58` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/${path}\`, {`
- `src/app/admin/member-data/route.ts:78` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if (action === "detail" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {`
- `src/app/admin/member-data/route.ts:101` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/member-data/route.ts:106` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/${path}\`, { cache: "no-store", redirect: "error", signal });`
- `src/app/admin/menu-data/route.ts:25` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/menu-data/route.ts:28` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `process.env.SOURCEINDIA_BULK215_LEGACY_READS !== "1";`
- `src/app/admin/menu-data/route.ts:29` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if (!base && !bulk215Shortcut && (request.nextUrl.searchParams.get("kind") !== "front" || process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1")) return json({ message: "The menu settings API is not configured." }, 503);`
- `src/app/admin/menu-data/route.ts:49` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if (process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1" && kind === "front") {`
- `src/app/admin/menu-data/route.ts:70` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/${path}\`, {`
- `src/app/admin/report-data/route.ts:30` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/report-data/route.ts:32` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const nativeLocation = params.get("action") === "options" && ["states", "cities"].includes(params.get("source") ?? "") && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1";`
- `src/app/admin/report-data/route.ts:36` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/${path}\`, {`
- `src/app/admin/site-settings-data/route.ts:17` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/site-settings-data/route.ts:30` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `response = await fetch(\`${base}/settings/site\`, {`
- `src/app/admin/submission-data/route.ts:30` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/submission-data/route.ts:43` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `else if (process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" && path.startsWith("registrations/server-side?")) {`
- `src/app/admin/submission-data/route.ts:45` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `} else if (path === "registrations" && process.env.SOURCEINDIA_BULK218_LEGACY_READS !== "1" &&`
- `src/app/admin/submission-data/route.ts:52` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `response = await fetch(\`${base}/${path}\`, {cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000)});`
- `src/app/admin/submission-data/route.ts:61` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const nativeRegistrationGrid = process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" &&`
- `src/app/admin/submission-data/route.ts:63` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const nativeRegistrationExport = process.env.SOURCEINDIA_BULK218_LEGACY_READS !== "1" &&`
- `src/app/admin/support-data/route.ts:29` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/support-data/route.ts:35` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const native = process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1";`
- `src/app/admin/support-data/route.ts:55` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `response = await fetch(\`${base}/${path}\`, {`
- `src/app/admin/user-history-data/route.ts:35` [Admin | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/app/admin/user-history-data/route.ts:44` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `else if (process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1" &&`
- `src/app/admin/user-history-data/route.ts:51` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `} else if (process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" && path === "signup/all_users") {`
- `src/app/admin/user-history-data/route.ts:57` [Admin | FETCH_BASE | BLOCKER_OR_REVIEW]: `response = await fetch(\`${base}/${path}\`, {cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000)});`
- `src/app/admin/user-history-data/route.ts:64` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `const nativeHistoryExport = action === "export" && process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1";`
- `src/app/admin/user-history-data/route.ts:66` [Admin | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1" &&`
- `src/app/api/account/change-password/route.ts:27` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/account/change-password/route.ts:32` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const upstream = await fetch(\`${base}/signup/change-password\`, {`
- `src/app/api/account/enquiries/route.ts:36` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/account/enquiries/route.ts:56` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const upstream = (path: string, data?: object) => fetch(\`${base}/${path}\`, {`
- `src/app/api/account/enquiry-directory/route.ts:41` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/account/enquiry-directory/route.ts:49` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const upstream = (path: string) => fetch(\`${base}/${path}\`, {`
- `src/app/api/account/lead-inbox/route.ts:49` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/account/lead-inbox/route.ts:65` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/${path}\`, {`
- `src/app/api/account/products/route.ts:21` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/account/products/route.ts:29` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const upstream = (path: string) => fetch(\`${base}/${path}\`, {`
- `src/app/api/account/session/route.ts:12` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = safeAuthenticationBase(process.env.NEXT_PUBLIC_API_BASE_URL);`
- `src/app/api/account/sourcing-interest/route.ts:41` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/account/sourcing-interest/route.ts:54` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const upstream = (path: string, data?: object) => fetch(\`${base}/${path}\`, {`
- `src/app/api/admin-session/route.ts:26` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL;`
- `src/app/api/site-settings/route.ts:34` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/site-settings/route.ts:39` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/settings/front-site\`, {`
- `src/app/api/support/track/route.ts:20` [API | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");`
- `src/app/api/support/track/route.ts:31` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const lookup = await fetch(\`${base}/tickets/track-ticket\`, { ...init, method: "POST", body: credentials });`
- `src/app/api/support/track/route.ts:40` [API | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response = await fetch(\`${base}/tickets/support-ticket/track/${encodeURIComponent(verifiedNumber)}?${query}\`, init);`
- `src/app/v2/api/[...legacy]/route.ts:6` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `import { legacyExpressBridgeRequest } from '@/lib/localLegacyExpressBridge';`
- `src/app/v2/api/[...legacy]/route.ts:9` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export const GET = legacyExpressBridgeRequest;`
- `src/app/v2/api/[...legacy]/route.ts:10` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export const HEAD = legacyExpressBridgeRequest;`
- `src/app/v2/api/[...legacy]/route.ts:11` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export const OPTIONS = legacyExpressBridgeRequest;`
- `src/app/v2/api/[...legacy]/route.ts:12` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export const POST = legacyExpressBridgeRequest;`
- `src/app/v2/api/[...legacy]/route.ts:13` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export const PUT = legacyExpressBridgeRequest;`
- `src/app/v2/api/[...legacy]/route.ts:14` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export const PATCH = legacyExpressBridgeRequest;`
- `src/app/v2/api/[...legacy]/route.ts:15` [API | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export const DELETE = legacyExpressBridgeRequest;`
- `src/components/products/ProductEnquiryModal.tsx:12` [Other | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response=await fetch(\`${base}/${path}\`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});`
- `src/components/products/ProductReviewModal.tsx:51` [Other | FETCH_BASE | BLOCKER_OR_REVIEW]: `const response=await fetch(\`${base}/products/company-review\`,{`
- `src/components/public/CompanyEnquiryModal.tsx:8` [Other | FETCH_BASE | BLOCKER_OR_REVIEW]: `async function post(path:string,body:Record<string,unknown>){const base=getApiBaseUrl();if(!base)throw new Error("API URL is not configured");const response=await fetch(\`${base}/${path}\`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const `
- `src/lib/accountEdit.ts:69` [Shared | FETCH_BASE | BLOCKER_OR_REVIEW]: `const result = await fetch(\`${base}/signup/update-profile\`, {`
- `src/lib/accountSession.test.mjs:16` [Shared | API_LITERAL | BLOCKER_OR_REVIEW]: `assert.equal(safeAuthenticationBase('https://api.example.com/v2/api')?.href, 'https://api.example.com/v2/api/');`
- `src/lib/accountSession.test.mjs:17` [Shared | API_LITERAL | BLOCKER_OR_REVIEW]: `assert.equal(safeAuthenticationBase('http://localhost:4000/v2/api/')?.href, 'http://localhost:4000/v2/api/');`
- `src/lib/accountSession.test.mjs:21` [Shared | API_LITERAL | BLOCKER_OR_REVIEW]: `for (const url of ['http://api.example.com/v2/api', 'https://user:pass@api.example.com/', 'https://api.example.com/?token=x', 'https://api.example.com/#fragment', 'javascript:alert(1)', 'not-a-url']) {`
- `src/lib/api.ts:5` [Shared | SERVER_API_ORIGIN | CONFIG_REVIEW]: `const serverOrigin = process.env.SOURCEINDIA_NEXT_ORIGIN?.replace(/\/+$/, "");`
- `src/lib/api.ts:6` [Shared | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `const legacyServerBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");`
- `src/lib/api.ts:11` [Shared | REMOTE_API_CONFIG | BLOCKER_OR_REVIEW]: `if (!base) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured");`
- `src/lib/asset.ts:7` [Shared | REMOTE_API_CONFIG | MEDIA_REVIEW]: `const api = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();`
- `src/lib/localBulk121TicketWriteBridge.ts:8` [Shared | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `import {legacyExpressBridgeRequest} from '@/lib/localLegacyExpressBridge';`
- `src/lib/localBulk121TicketWriteBridge.ts:11` [Shared | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export async function guardedLegacyTicketWrite(request:NextRequest):Promise<Response>{`
- `src/lib/localBulk121TicketWriteBridge.ts:17` [Shared | BRIDGE_FLAG | BRIDGE_REVIEW]: `if(process.env.SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED!=='1')`
- `src/lib/localBulk121TicketWriteBridge.ts:19` [Shared | BRIDGE_FLAG | BRIDGE_REVIEW]: `if(process.env.SOURCEINDIA_LEGACY_COMPAT_WRITES!=='1')`
- `src/lib/localBulk121TicketWriteBridge.ts:25` [Shared | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `return legacyExpressBridgeRequest(request);`
- `src/lib/localBulk219AdminReads.ts:22` [Shared | LEGACY_FALLBACK_FLAG | FALLBACK_REVIEW]: `if(process.env.SOURCEINDIA_BULK219_LEGACY_READS === '1') return false;`
- `src/lib/localLegacyExpressBridge.ts:36` [Shared | EXPRESS_SOURCE_IMPORT | BLOCKER_OR_REVIEW]: `const file = resolve(process.cwd(), 'legacy/sourceindia-express/compat-app.cjs');`
- `src/lib/localLegacyExpressBridge.ts:73` [Shared | BRIDGE_CALL | BLOCKER_OR_REVIEW]: `export async function legacyExpressBridgeRequest(request: Request): Promise<Response> {`
- `src/lib/localLegacyExpressBridge.ts:78` [Shared | BRIDGE_FLAG | BRIDGE_REVIEW]: `&& process.env.SOURCEINDIA_LEGACY_COMPAT_PRODUCTION !== '1')`
- `src/lib/localLegacyExpressBridge.ts:81` [Shared | BRIDGE_FLAG | BRIDGE_REVIEW]: `if (!read && process.env.SOURCEINDIA_LEGACY_COMPAT_WRITES !== '1')`
- `src/lib/localLegacyExpressBridge.ts:85` [Shared | BRIDGE_FLAG | BRIDGE_REVIEW]: `&& process.env.SOURCEINDIA_LEGACY_COMPAT_SIDE_EFFECTFUL_GET !== '1')`
- `src/proxy.ts:4` [Other | PROXY_REWRITE | BLOCKER_OR_REVIEW]: `export function proxy(request: NextRequest) {`

## Scan warnings

- None

## BULK222 bridge gating verdict

**NOT READY TO CERTIFY** from static checks alone. Resolve/accept every code-level finding and run authenticated, role-scoped, file/media, write denial and feature-route parity tests with bridge disabled. Only then disable legacy GET default. Keep private/public asset resolution unchanged.
