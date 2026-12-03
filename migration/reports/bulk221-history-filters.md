# BULK221 User History bucket filters and steps sorting

Values from `src/lib/adminUserHistory.ts`:
- `active_seller`
- `inactive_seller`
- `not_completed_seller`
- `not_approve_seller`
- `delete_seller`
- `active_buyer`
- `inactive_buyer`
- `not_approve_buyer`
- `delete_buyer`

## Full-src User History UI references
Direct Admin TSX/JSX linkage verified: YES

- `src/app/admin/mail-history-data/route.ts`: mail_type, status
  - L9: `const recipientFields = ["id", "user_name", "user_email", "mail", "email_id", "organization_name", "mail_type_label", "delivery_status",`
  - L12: `const recipientSort = ["id", "user_name", "organization_name", "mail_type", "delivery_status", "is_open", "opened_at", "country", "mail_send_time"];`
  - L42: `const sortBy = params.get("sortBy") ?? "";`
  - L47: `sortBy: (detail ? recipientSort : listSort).includes(sortBy) ? sortBy : "id",`
- `src/components/admin/AdminMailHistoryDetails.tsx`: mail_type, status
  - L30: `{ key: "mail_type", label: "Mail Type", render: (row) => <span className="text-nowrap">{leadText(row.mail_type_label) || "-"}</span> },`
- `src/components/admin/AdminUserHistory.tsx`: getUserHistoryData, steps, status, role
  - L7: `import { getUserHistoryData } from "@/lib/adminUserHistory";`
  - L68: `const result = await getUserHistoryData<LeadListResult>("list", params, signal);`
  - L75: `{ key: "steps", label: "Steps", render: (row) => {`
  - L96: `const rows = await getUserHistoryData<LeadRecord[]>("export");`
- `src/components/admin/menu.ts`: role

- `src/components/admin/UserHistoryFilters.tsx`: getUserHistoryData, userHistorySteps, mail_type, role
  - L5: `import { getUserHistoryData, userHistorySteps, userHistoryTextFilters } from "@/lib/adminUserHistory";`
  - L9: `type Draft = Partial<Record<(typeof userHistoryTextFilters)[number][0] | "country" | "state" | "city" | "mail_type", string>>;`
  - L10: `const stepOptions = userHistorySteps.map(([id, name]) => ({ id, name }));`
  - L21: `void getUserHistoryData<Option[]>(action, params, controller.signal).then((options) => {`
  - L70: `<HistorySelect label="Steps" value={draft.mail_type ?? ""} change={(mail_type) => setDraft({ ...draft, mail_type })}`
- `src/lib/adminUserHistory.ts`: getUserHistoryData, userHistorySteps
  - L1: `export const userHistorySteps = [`
  - L22: `export async function getUserHistoryData<T>(`
- `src/lib/localBulk149SellerMailHistories.ts`: mail_type, status, is_delete
  - L25: `const senderFields='smh.seller_mail_history_id AS id,smh.user_id,u.fname,u.lname,u.email AS user_email,ci.organization_name,e.title AS mail_title,smh.mail_type,smh.country,smh.stat`
  - L72: `const sortBy=orders[q.get('sortBy')||'id']||orders.id,direction=orderDir(q.get('sort'),'DESC');`
  - L73: `const deleted=q.get('getDeleted')==='true'?1:0,company=q.get('companyId')||null,mailType=q.get('mail_type')||null;`
  - L75: `const terms=['smh.is_delete=?','(? IS NULL OR smh.company_id=?)','(? IS NULL OR smh.mail_type=?)','(mm.code LIKE ? OR mm.list LIKE ? OR mm.type LIKE ?)'];`
  - L81: `db.execute<Dict[]>(SELECT COUNT(DISTINCT mm.mail_master_id) AS total ${mailJoin} WHERE smh.is_delete=?,[deleted]),`
  - L94: `const sort=orderDir(q.get('sort')),order=detailFilters[q.get('sortBy')||'id']||detailFilters.id;`
  - L97: `const where=smh.mail_code=? AND smh.is_delete=? AND (?='all' OR (?='pending' AND smh.is_sent=0 AND smh.is_failed=0 AND smh.status=1) OR (?='success' AND smh.is_sent=1) OR (?='fail`
  - L130: `const mailFields='seller_mail_history_id AS id,uuid,mail_type,mail_template_id,mail,mail_code,email_id,user_id,is_sent,is_failed,company_id,mail_send_time,open_token,is_open,open_c`
  - L133: `export async function updateSellerMailFlag(req:NextRequest,raw:string,key:'status'|'is_delete'){`
- `src/lib/localBulk172SellerMail.ts`: mail_type, status, is_delete
  - L122: `(uuid,mail_type,mail_template_id,mail,mail_code,email_id,user_id,is_sent,is_failed,company_id,`
- `src/lib/localBulk219AdminReads.ts`: status


## Native SQL scope
BULK221 uses static allowlisted `users` flags, bound 0/1 SQL parameters, shared filtered count and paginated data query, and `steps` → `u.step` sort.

## Important parity limitation
History Express signup/server-side never consumed mail_type or steps; this adds filter behavior following current Sellers/Buyers classification. Authenticated parity remains NOT VERIFIED.

No React/DB/schema/bridge modifications. No authenticated credentials, writes, or Express-vs-Next live parity tests.
