# BULK233 — full Admin source API inventory

Scanned 382 src/app/admin files and 196 UI/import-reachable files; 277 route adapters, 422 explicit native V2 route files.
Found 30 file/line API references (16 unique endpoint/state groups), 71 query/action references, 123 dynamic helper call candidates.
**This is a static inventory, not a claim of complete UI runtime coverage.** No DB writes or auth data collected.

## Exact distinct API references
- [ADMIN_ROUTE_PRESENT] `/admin/api/local/testimonials/images/` — Admin route registered; src/components/admin/AdminContentMaster.tsx:66
- [DYNAMIC_REVIEW] `/admin/api/local/testimonials/images/${encodeURIComponent` — requires runtime URL resolution; src/components/admin/AdminContentMaster.tsx:63
- [ADAPTER_PRESENT] `/admin/circular-data?${query` — signed adapter exists; data shape/runtime not verified; src/lib/adminCircular.ts:16, src/lib/adminCircular.ts:16
- [ADAPTER_PRESENT] `/admin/enquiry-data?${params` — signed adapter exists; data shape/runtime not verified; src/lib/adminEnquiries.ts:47, src/lib/adminEnquiries.ts:47
- [ADAPTER_PRESENT] `/admin/home-settings-data` — signed adapter exists; data shape/runtime not verified; src/components/admin/AdminHomeSettings.tsx:6
- [ADAPTER_PRESENT] `/admin/mail-history-data?${params` — signed adapter exists; data shape/runtime not verified; src/lib/adminMailHistory.ts:54, src/lib/adminMailHistory.ts:54
- [ADAPTER_PRESENT] `/admin/management-data?${query` — signed adapter exists; data shape/runtime not verified; src/lib/adminManagement.ts:32, src/lib/adminManagement.ts:32
- [ADAPTER_PRESENT] `/admin/member-data?${params` — signed adapter exists; data shape/runtime not verified; src/lib/adminMembers.ts:7, src/lib/adminMembers.ts:7
- [ADAPTER_PRESENT] `/admin/menu-data?${params` — signed adapter exists; data shape/runtime not verified; src/lib/adminMenuSettings.ts:8, src/lib/adminMenuSettings.ts:8
- [ADAPTER_PRESENT] `/admin/report-data?${params` — signed adapter exists; data shape/runtime not verified; src/components/admin/AdminReports.tsx:26, src/components/admin/AdminReports.tsx:26
- [ADAPTER_PRESENT] `/admin/site-settings-data` — signed adapter exists; data shape/runtime not verified; src/app/admin/(protected)/site_settings/page.tsx:6
- [ADAPTER_PRESENT] `/admin/submission-data?${params` — signed adapter exists; data shape/runtime not verified; src/lib/adminSubmissions.ts:7, src/lib/adminSubmissions.ts:7
- [ADAPTER_PRESENT] `/admin/support-data?${query` — signed adapter exists; data shape/runtime not verified; src/lib/adminSupport.ts:13, src/lib/adminSupport.ts:13
- [ADAPTER_PRESENT] `/admin/user-activity-data?${query` — signed adapter exists; data shape/runtime not verified; src/lib/adminUserActivity.ts:11, src/lib/adminUserActivity.ts:11
- [ADAPTER_PRESENT] `/admin/user-history-data?${query` — signed adapter exists; data shape/runtime not verified; src/lib/adminUserHistory.ts:29, src/lib/adminUserHistory.ts:29
- [APP_API_PRESENT] `/api/admin-session` — Next app API route registered; src/components/admin/AdminLogin.tsx:46, src/components/admin/AdminLogin.tsx:46, src/components/admin/AdminShell.tsx:32, src/components/admin/AdminShell.tsx:32

## Source query parameter values
- `src/components/admin/AdminContentMaster.tsx:192` — sortBy=sort.field (URLSearchParams.object)
- `src/components/admin/AdminContentMaster.tsx:192` — sort=sort.direction (URLSearchParams.object)
- `src/components/admin/AdminContentMaster.tsx:194` — getDeleted=String(deleted) (URLSearchParams.set)
- `src/components/admin/AdminEmailForm.tsx:20` — kind=emails (URLSearchParams.object)
- `src/components/admin/AdminEmailForm.tsx:20` — action=detail (URLSearchParams.object)
- `src/components/admin/AdminEmailList.tsx:53` — kind=emails (URLSearchParams.set)
- `src/components/admin/AdminEmailList.tsx:76` — kind=emails (URLSearchParams.object)
- `src/components/admin/AdminEmailList.tsx:76` — action=export (URLSearchParams.object)
- `src/components/admin/AdminEnquiryDetail.tsx:58` — action=open-detail (URLSearchParams.object)
- `src/components/admin/AdminEnquiryDetail.tsx:113` — action=detail (URLSearchParams.object)
- `src/components/admin/AdminEnquiryList.tsx:36` — type=leadText (INLINE_QUERY)
- `src/components/admin/AdminEnquiryList.tsx:53` — type=leadText (INLINE_QUERY)
- `src/components/admin/AdminEnquiryList.tsx:179` — view=group (URLSearchParams.object)
- `src/components/admin/AdminEnquiryList.tsx:180` — sortBy=sort.column.sortKey ?? "id" (URLSearchParams.object)
- `src/components/admin/AdminEnquiryList.tsx:180` — sort=sort.direction === 1 ? "ASC" : "DESC" (URLSearchParams.object)
- `src/components/admin/AdminEnquiryList.tsx:199` — action=counts (URLSearchParams.object)
- `src/components/admin/AdminMailHistory.tsx:36` — type=leadText (INLINE_QUERY)
- `src/components/admin/AdminManagement.tsx:35` — status=action (INLINE_QUERY)
- `src/components/admin/AdminProductForm.tsx:27` — status=1 (INLINE_QUERY)
- `src/components/admin/AdminProductList.tsx:58` — sortBy=sort.field (URLSearchParams.object)
- `src/components/admin/AdminProductList.tsx:58` — sort=sort.direction (URLSearchParams.object)
- `src/components/admin/AdminProductList.tsx:59` — getDeleted=String(deleted) (URLSearchParams.object)
- `src/components/admin/AdminReports.tsx:44` — action=options (URLSearchParams.object)
- `src/components/admin/AdminReports.tsx:100` — action=export (URLSearchParams.object)
- `src/components/admin/AdminReports.tsx:167` — action=options (URLSearchParams.object)
- `src/components/admin/AdminShell.tsx:41` — status=1 (INLINE_QUERY)
- `src/components/admin/AdminSubmissionList.tsx:175` — kind=kind (URLSearchParams.set)
- `src/components/admin/AdminSubmissionList.tsx:225` — action=export (URLSearchParams.object)
- `src/components/admin/AdminUserHistory.tsx:76` — status=activityStatus (INLINE_QUERY)
- `src/components/admin/CatalogMaster.tsx:151` — status=1 (INLINE_QUERY)
- `src/components/admin/CatalogMaster.tsx:241` — sortBy=sort.field (URLSearchParams.object)
- `src/components/admin/CatalogMaster.tsx:241` — sort=sort.direction (URLSearchParams.object)
- `src/components/admin/DashboardSections.tsx:12` — kind=leadText (INLINE_QUERY)
- `src/components/admin/DashboardSections.tsx:41` — view=dashboard (URLSearchParams.set)
- `src/components/admin/DashboardStockCharts.tsx:149` — type=ALLACTIVE (INLINE_QUERY)
- `src/components/admin/DashboardTable.tsx:39` — sortBy=sort.key (URLSearchParams.object)
- `src/components/admin/DashboardTable.tsx:39` — sort=sort.direction (URLSearchParams.object)
- `src/components/admin/MailHistoryPreview.tsx:27` — sortBy=id (URLSearchParams.object)
- `src/components/admin/MailHistoryPreview.tsx:27` — sort=ASC (URLSearchParams.object)
- `src/components/admin/MailHistoryPreview.tsx:32` — kind=emails (URLSearchParams.object)
- `src/components/admin/MailHistoryPreview.tsx:32` — action=detail (URLSearchParams.object)
- `src/components/admin/MemberDetails.tsx:138` — action=detail (URLSearchParams.object)
- `src/components/admin/MemberListing.tsx:89` — kind=buyers (URLSearchParams.object)
- `src/components/admin/MemberListing.tsx:89` — action=sourcing (URLSearchParams.object)
- `src/components/admin/MemberListing.tsx:139` — action=messages (URLSearchParams.object)
- `src/components/admin/MemberListing.tsx:143` — sortBy=sort.field (URLSearchParams.object)
- `src/components/admin/MemberListing.tsx:143` — sort=sort.direction (URLSearchParams.object)
- `src/components/admin/MembershipPlanForm.tsx:41` — kind=membership_plan (URLSearchParams.object)
- `src/components/admin/MembershipPlanForm.tsx:41` — action=detail (URLSearchParams.object)
- `src/components/admin/RegisteredMembers.tsx:50` — kind=sellers (URLSearchParams.set)
- `src/components/admin/RegisteredMembers.tsx:56` — kind=buyers (URLSearchParams.set)
- `src/components/admin/UnusedCategoryReports.tsx:43` — getDeleted=false (URLSearchParams.set)
- `src/components/admin/UnusedCategoryReports.tsx:65` — getDeleted=false (URLSearchParams.object)
- `src/lib/adminCircular.ts:15` — action=action (URLSearchParams.set)
- `src/lib/adminMailHistory.ts:53` — action=action (URLSearchParams.set)
- `src/lib/adminManagement.ts:30` — kind=kind (URLSearchParams.set)
- `src/lib/adminManagement.ts:31` — action=action (URLSearchParams.set)
- `src/lib/adminSupport.ts:12` — action=action (URLSearchParams.set)
- `src/lib/adminUserActivity.ts:10` — action=action (URLSearchParams.set)
- `src/lib/adminUserHistory.ts:28` — action=action (URLSearchParams.set)
- `src/lib/localAccountDatabase.ts:37` — status=1 (INLINE_QUERY)
- `src/lib/localAccountDatabase.ts:50` — status=1 (INLINE_QUERY)
- `src/lib/localAccountDatabase.ts:64` — status=1 (INLINE_QUERY)
- `src/lib/localAdminFaqAuth.ts:18` — status=200 (INLINE_QUERY)
- `src/lib/localCompanyProfile.ts:32` — status=1 (INLINE_QUERY)
- `src/lib/localContentNavigation.ts:3` — status=1 (INLINE_QUERY)
- `src/lib/localContentNavigation.ts:4` — status=1 (INLINE_QUERY)
- `src/lib/localContentNavigation.ts:6` — status=1 (INLINE_QUERY)
- `src/lib/localContentNavigation.ts:14` — status=1 (INLINE_QUERY)
- `src/lib/localContentNavigation.ts:15` — status=1 (INLINE_QUERY)
- `src/lib/localContentNavigation.ts:18` — status=1 (INLINE_QUERY)

## Dynamic API call candidates requiring runtime verification
- `src/app/admin/(protected)/dashboard/page.tsx:46` — document.getElementById: `document.getElementById(kind === "sellers" ? "today-register-seller" : "today-register-buyer")`
- `src/app/admin/(protected)/dashboard/page.tsx:75` — apiFetch: `apiFetch<unknown>("categories/master", { signal: AbortSignal.timeout(20000) })`
- `src/app/admin/(protected)/dashboard/page.tsx:88` — apiFetch<Counts>(path, { signal })
      .then: `apiFetch<Counts>(path, { signal }) .then((counts) => { if (!counts || typeof counts !== "object" || Array.isArray(counts)) throw new Error("Invalid counts"); if (!controller.signal.aborted) setData((previous) => ({ ...previous, [key]: counts })); })`
- `src/app/admin/(protected)/dashboard/page.tsx:88` — apiFetch: `apiFetch<Counts>(path, { signal })`
- `src/app/admin/(protected)/layout.tsx:7` — (await cookies()).get: `(await cookies()).get(adminSessionCookie)`
- `src/components/admin/AdminContentMaster.tsx:57` — date.getTime: `date.getTime()`
- `src/components/admin/AdminContentMaster.tsx:204` — apiFetch<Response>(request, { signal: controller.signal })
      .then((response) => {
        if (!Array.isArray(response?.data)) throw new Error("Invalid list response");
        if (!controller.signal.aborted) setState({ query: request, response });
      })
      .catch: `apiFetch<Response>(request, { signal: controller.signal }) .then((response) => { if (!Array.isArray(response?.data)) throw new Error("Invalid list response"); if (!controller.signal.aborted) setState({ query: request, response }); }) .catch(() => { if (!contro`
- `src/components/admin/AdminContentMaster.tsx:204` — apiFetch<Response>(request, { signal: controller.signal })
      .then: `apiFetch<Response>(request, { signal: controller.signal }) .then((response) => { if (!Array.isArray(response?.data)) throw new Error("Invalid list response"); if (!controller.signal.aborted) setState({ query: request, response }); })`
- `src/components/admin/AdminContentMaster.tsx:204` — apiFetch: `apiFetch<Response>(request, { signal: controller.signal })`
- `src/components/admin/AdminContentMaster.tsx:230` — next.delete: `next.delete(id)`
- `src/components/admin/AdminContentMaster.tsx:246` — apiFetch: `apiFetch<Response>(\`${config.endpoint}/server-side?${exportQuery}\`)`
- `src/components/admin/AdminEnquiryList.tsx:217` — next.delete: `next.delete(id)`
- `src/components/admin/AdminLegalPage.tsx:19` — apiFetch<PageResponse>(`pages/${pageId}`, { signal: controller.signal }).then((response) => {
      const page = response?.data ?? response;
      if (typeof page?.title !== "string" || typeof page.description !== "string") throw new Error("Invalid page response.");
      if (!controller.signal.aborted) setResult({ page: { title: page.title, description: page.description } });
    }).catch: `apiFetch<PageResponse>(\`pages/${pageId}\`, { signal: controller.signal }).then((response) => { const page = response?.data ?? response; if (typeof page?.title !== "string" || typeof page.description !== "string") throw new Error("Invalid page response."); if (!`
- `src/components/admin/AdminLegalPage.tsx:19` — apiFetch<PageResponse>(`pages/${pageId}`, { signal: controller.signal }).then: `apiFetch<PageResponse>(\`pages/${pageId}\`, { signal: controller.signal }).then((response) => { const page = response?.data ?? response; if (typeof page?.title !== "string" || typeof page.description !== "string") throw new Error("Invalid page response."); if (!`
- `src/components/admin/AdminLegalPage.tsx:19` — apiFetch: `apiFetch<PageResponse>(\`pages/${pageId}\`, { signal: controller.signal })`
- `src/components/admin/AdminLogin.tsx:20` — localStorage.getItem: `localStorage.getItem(rememberedEmailKey)`
- `src/components/admin/AdminProductForm.tsx:91` — apiFetch<ProductRow>(`products/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((product) => {
        if (!product || !("id" in product)) throw new Error("Invalid product response");
        if (!controller.signal.aborted) setResult({ id, product });
      })
      .catch: `apiFetch<ProductRow>(\`products/${encodeURIComponent(id)}\`, { signal: controller.signal }) .then((product) => { if (!product || !("id" in product)) throw new Error("Invalid product response"); if (!controller.signal.aborted) setResult({ id, product }); }) .catc`
- `src/components/admin/AdminProductForm.tsx:91` — apiFetch<ProductRow>(`products/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then: `apiFetch<ProductRow>(\`products/${encodeURIComponent(id)}\`, { signal: controller.signal }) .then((product) => { if (!product || !("id" in product)) throw new Error("Invalid product response"); if (!controller.signal.aborted) setResult({ id, product }); })`
- `src/components/admin/AdminProductForm.tsx:91` — apiFetch: `apiFetch<ProductRow>(\`products/${encodeURIComponent(id)}\`, { signal: controller.signal })`
- `src/components/admin/AdminProductList.tsx:33` — date.getTime: `date.getTime()`
- `src/components/admin/AdminProductList.tsx:35` — date.getFullYear: `date.getFullYear()`
- `src/components/admin/AdminProductList.tsx:35` — date.getMonth: `date.getMonth()`
- `src/components/admin/AdminProductList.tsx:35` — date.getDate: `date.getDate()`
- `src/components/admin/AdminProductList.tsx:35` — date.getHours: `date.getHours()`
- `src/components/admin/AdminProductList.tsx:35` — date.getMinutes: `date.getMinutes()`
- `src/components/admin/AdminProductList.tsx:35` — date.getHours: `date.getHours()`
- `src/components/admin/AdminProductList.tsx:71` — apiFetch<ListResponse>(`products/server-side?${query}`, { signal: controller.signal })
      .then((payload) => {
        if (!Array.isArray(payload?.data)) throw new Error("Invalid product response");
        if (!controller.signal.aborted) setResult({ query, payload });
      })
      .catch: `apiFetch<ListResponse>(\`products/server-side?${query}\`, { signal: controller.signal }) .then((payload) => { if (!Array.isArray(payload?.data)) throw new Error("Invalid product response"); if (!controller.signal.aborted) setResult({ query, payload }); }) .catch`
- `src/components/admin/AdminProductList.tsx:71` — apiFetch<ListResponse>(`products/server-side?${query}`, { signal: controller.signal })
      .then: `apiFetch<ListResponse>(\`products/server-side?${query}\`, { signal: controller.signal }) .then((payload) => { if (!Array.isArray(payload?.data)) throw new Error("Invalid product response"); if (!controller.signal.aborted) setResult({ query, payload }); })`
- `src/components/admin/AdminProductList.tsx:71` — apiFetch: `apiFetch<ListResponse>(\`products/server-side?${query}\`, { signal: controller.signal })`
- `src/components/admin/AdminProductList.tsx:96` — next.delete: `next.delete(id)`
- `src/components/admin/AdminProductList.tsx:108` — apiFetch: `apiFetch<ListResponse>(\`products/server-side?${fullQuery}\`)`
- `src/components/admin/AdminProductList.tsx:261` — params.get: `params.get("id")`
- `src/components/admin/AdminProductList.tsx:262` — params.get: `params.get("cid")`
- `src/components/admin/AdminReports.tsx:114` — date.getTime: `date.getTime()`
- `src/components/admin/AdminRowActions.tsx:49` — event.currentTarget.getBoundingClientRect: `event.currentTarget.getBoundingClientRect()`
- `src/components/admin/AdminSeoPages.tsx:110` — apiFetch: `apiFetch<LeadListResult>(\`seo_pages/server-side?${query}\`, { signal })`
- `src/components/admin/AdminSeoPages.tsx:131` — apiFetch<LeadRecord>(`seo_pages/${id}`, { signal: controller.signal }).then((detail) => {
      if (!detail || typeof detail !== "object" || Array.isArray(detail)) throw new Error("Invalid SEO detail response.");
      if (!controller.signal.aborted) setForm((previous) => ({ key: previous.key + 1, row: { ...row, ...detail } }));
    }).catch: `apiFetch<LeadRecord>(\`seo_pages/${id}\`, { signal: controller.signal }).then((detail) => { if (!detail || typeof detail !== "object" || Array.isArray(detail)) throw new Error("Invalid SEO detail response."); if (!controller.signal.aborted) setForm((previous) =>`
- `src/components/admin/AdminSeoPages.tsx:131` — apiFetch<LeadRecord>(`seo_pages/${id}`, { signal: controller.signal }).then: `apiFetch<LeadRecord>(\`seo_pages/${id}\`, { signal: controller.signal }).then((detail) => { if (!detail || typeof detail !== "object" || Array.isArray(detail)) throw new Error("Invalid SEO detail response."); if (!controller.signal.aborted) setForm((previous) =>`
- `src/components/admin/AdminSeoPages.tsx:131` — apiFetch: `apiFetch<LeadRecord>(\`seo_pages/${id}\`, { signal: controller.signal })`
- `src/components/admin/AdminSettings.tsx:81` — (async () => {
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body?.message || `${heading} could not be loaded.`);
        if (!controller.signal.aborted) setData({ settings: body as HomeValues });
      } catch (error: unknown) {
        if (!controller.signal.aborted) setData({ error: error instanceof Error ? error.message : `${heading} could not be loaded.` });
      }
    }): `(async () => { try { const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal }); const body = await response.json(); if (!response.ok) throw new Error(body?.message || \`${heading} could not be loaded.\`); if (!controller.signal.abo`
- `src/components/admin/AdminSettings.tsx:83` — fetch: `fetch(endpoint, { cache: "no-store", signal: controller.signal })`
- `src/components/admin/AdminShell.tsx:41` — apiFetch<unknown>("shortcut/shortcut_menus?status=1").then(data=>{
   if(mounted)setShortcuts(Array.isArray(data)?data.filter((x):x is {id?:string|number;name:string;link?:string}=>typeof x==="object"&&x!==null&&"name" in x&&typeof (x as {name:unknown}).name==="string"):[]);
 }).catch(()=>{if(mounted)setShortcuts([])}).finally: `apiFetch<unknown>("shortcut/shortcut_menus?status=1").then(data=>{ if(mounted)setShortcuts(Array.isArray(data)?data.filter((x):x is {id?:string|number;name:string;link?:string}=>typeof x==="object"&&x!==null&&"name" in x&&typeof (x as {name:unknown}).name==="s`
- `src/components/admin/AdminShell.tsx:41` — apiFetch<unknown>("shortcut/shortcut_menus?status=1").then(data=>{
   if(mounted)setShortcuts(Array.isArray(data)?data.filter((x):x is {id?:string|number;name:string;link?:string}=>typeof x==="object"&&x!==null&&"name" in x&&typeof (x as {name:unknown}).name==="string"):[]);
 }).catch: `apiFetch<unknown>("shortcut/shortcut_menus?status=1").then(data=>{ if(mounted)setShortcuts(Array.isArray(data)?data.filter((x):x is {id?:string|number;name:string;link?:string}=>typeof x==="object"&&x!==null&&"name" in x&&typeof (x as {name:unknown}).name==="s`
- `src/components/admin/AdminShell.tsx:41` — apiFetch<unknown>("shortcut/shortcut_menus?status=1").then: `apiFetch<unknown>("shortcut/shortcut_menus?status=1").then(data=>{ if(mounted)setShortcuts(Array.isArray(data)?data.filter((x):x is {id?:string|number;name:string;link?:string}=>typeof x==="object"&&x!==null&&"name" in x&&typeof (x as {name:unknown}).name==="s`
- `src/components/admin/AdminShell.tsx:41` — apiFetch: `apiFetch<unknown>("shortcut/shortcut_menus?status=1")`
- `src/components/admin/AdminUserActivities.tsx:46` — getUserActivityData<ActivityCounts>("counts", undefined, controller.signal).then((counts) => {
      if (!controller.signal.aborted) {
        const theme = getComputedStyle(document.documentElement);
        const colors = stats.map(({ color, fallback }) => theme.getPropertyValue(`--bs-${color}`).trim() || fallback);
        setResult({ counts, colors });
      }
    }).catch: `getUserActivityData<ActivityCounts>("counts", undefined, controller.signal).then((counts) => { if (!controller.signal.aborted) { const theme = getComputedStyle(document.documentElement); const colors = stats.map(({ color, fallback }) => theme.getPropertyValue(`
- `src/components/admin/AdminUserActivities.tsx:49` — theme.getPropertyValue(`--bs-${color}`).trim: `theme.getPropertyValue(\`--bs-${color}\`).trim()`
- `src/components/admin/AdminUserActivities.tsx:49` — theme.getPropertyValue: `theme.getPropertyValue(\`--bs-${color}\`)`
- `src/components/admin/CatalogMaster.tsx:118` — apiFetch<Row[] | { data?: Row[] }>(endpoint, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setResult({ endpoint, rows: optionsFrom(response) });
      })
      .catch: `apiFetch<Row[] | { data?: Row[] }>(endpoint, { signal: controller.signal }) .then((response) => { if (!controller.signal.aborted) setResult({ endpoint, rows: optionsFrom(response) }); }) .catch(() => { if (!controller.signal.aborted) setResult({ endpoint, rows`
- `src/components/admin/CatalogMaster.tsx:118` — apiFetch<Row[] | { data?: Row[] }>(endpoint, { signal: controller.signal })
      .then: `apiFetch<Row[] | { data?: Row[] }>(endpoint, { signal: controller.signal }) .then((response) => { if (!controller.signal.aborted) setResult({ endpoint, rows: optionsFrom(response) }); })`
- `src/components/admin/CatalogMaster.tsx:118` — apiFetch: `apiFetch<Row[] | { data?: Row[] }>(endpoint, { signal: controller.signal })`
- `src/components/admin/CatalogMaster.tsx:245` — apiFetch<ListResponse>(request, { signal: controller.signal })
      .then((payload) => {
        if (!controller.signal.aborted) setResult({ key: request, payload });
      })
      .catch: `apiFetch<ListResponse>(request, { signal: controller.signal }) .then((payload) => { if (!controller.signal.aborted) setResult({ key: request, payload }); }) .catch(() => { if (!controller.signal.aborted) setResult({ key: request, error: true }); })`
- `src/components/admin/CatalogMaster.tsx:245` — apiFetch<ListResponse>(request, { signal: controller.signal })
      .then: `apiFetch<ListResponse>(request, { signal: controller.signal }) .then((payload) => { if (!controller.signal.aborted) setResult({ key: request, payload }); })`
- `src/components/admin/CatalogMaster.tsx:245` — apiFetch: `apiFetch<ListResponse>(request, { signal: controller.signal })`
- `src/components/admin/CatalogMaster.tsx:277` — apiFetch<Row>(`${master.endpoint}/${encodeURIComponent(row.id)}`, { signal: controller.signal }).then((detail) => {
      if (controller.signal.aborted) return;
      setEditing({ ...row, ...detail });
      setFormKey((value) => value + 1);
      setDetailStatus(undefined);
    }).catch: `apiFetch<Row>(\`${master.endpoint}/${encodeURIComponent(row.id)}\`, { signal: controller.signal }).then((detail) => { if (controller.signal.aborted) return; setEditing({ ...row, ...detail }); setFormKey((value) => value + 1); setDetailStatus(undefined); }).catch`
- `src/components/admin/CatalogMaster.tsx:277` — apiFetch<Row>(`${master.endpoint}/${encodeURIComponent(row.id)}`, { signal: controller.signal }).then: `apiFetch<Row>(\`${master.endpoint}/${encodeURIComponent(row.id)}\`, { signal: controller.signal }).then((detail) => { if (controller.signal.aborted) return; setEditing({ ...row, ...detail }); setFormKey((value) => value + 1); setDetailStatus(undefined); })`
- `src/components/admin/CatalogMaster.tsx:277` — apiFetch: `apiFetch<Row>(\`${master.endpoint}/${encodeURIComponent(row.id)}\`, { signal: controller.signal })`
- `src/components/admin/CatalogMaster.tsx:289` — apiFetch: `apiFetch<Row[] | { data?: Row[] }>(master.endpoint)`
- `src/components/admin/CatalogMaster.tsx:290` — optionsFrom(response).filter((row) => !master.deletedRoute || Number(row.is_delete) === Number(deleted)).map: `optionsFrom(response).filter((row) => !master.deletedRoute || Number(row.is_delete) === Number(deleted)).map((row) => ({ ...row, getStatus: label(row.getStatus) || (Number(row.status) === 1 ? "Active" : "Inactive"), created_at: leadDate(row.created_at), update`
- `src/components/admin/CatalogMaster.tsx:300` — apiFetch: `apiFetch<Row[] | { data?: Row[] }>(\`${master.endpoint}?${filterQuery}\`)`
- `src/components/admin/CatalogMaster.tsx:374` — form.get: `form.get("startDate")`
- `src/components/admin/CatalogMaster.tsx:374` — form.get: `form.get("endDate")`
- `src/components/admin/CatalogMaster.tsx:404` — next.delete: `next.delete(id)`
- `src/components/admin/CatalogMaster.tsx:424` — next.delete: `next.delete(row.id)`
- `src/components/admin/CategoryGraphs.tsx:79` — apiFetch<Graph>(path, { signal }).then(normalizeGraph).then((result) => {
      if (controller.signal.aborted) return;
      const options = result.labels!.flatMap((label, value) =>
        result.datasets.some((dataset) => dataset.data[value] > 0) ? [{ label, value }] : [],
      );
      setSelected(options.length > 30 ? options.slice(0, 10) : options);
      setGraph(result);
    }).catch: `apiFetch<Graph>(path, { signal }).then(normalizeGraph).then((result) => { if (controller.signal.aborted) return; const options = result.labels!.flatMap((label, value) => result.datasets.some((dataset) => dataset.data[value] > 0) ? [{ label, value }] : [], ); s`
- `src/components/admin/CategoryGraphs.tsx:79` — apiFetch<Graph>(path, { signal }).then(normalizeGraph).then: `apiFetch<Graph>(path, { signal }).then(normalizeGraph).then((result) => { if (controller.signal.aborted) return; const options = result.labels!.flatMap((label, value) => result.datasets.some((dataset) => dataset.data[value] > 0) ? [{ label, value }] : [], ); s`
- `src/components/admin/CategoryGraphs.tsx:79` — apiFetch<Graph>(path, { signal }).then: `apiFetch<Graph>(path, { signal }).then(normalizeGraph)`
- `src/components/admin/CategoryGraphs.tsx:79` — apiFetch: `apiFetch<Graph>(path, { signal })`
- `src/components/admin/DashboardStockCharts.tsx:20` — scriptLoads.get: `scriptLoads.get(path)`
- `src/components/admin/DashboardStockCharts.tsx:28` — scriptLoads.delete: `scriptLoads.delete(path)`
- `src/components/admin/DashboardStockCharts.tsx:149` — apiFetch: `apiFetch<ChartRow[]>(path + (overall && requestOverall ? "?type=ALLACTIVE" : ""), { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]), })`
- `src/components/admin/DashboardStockCharts.tsx:154` — rows
        .filter((row) => typeof row?.date === "string" && row.date)
        .map((row) => ({
          row,
          date: new Date(/^\d{4}-\d{2}-\d{2}$/.test(row.date ?? "")
            ? row.date + "T00:00:00"
            : row.date ?? ""),
        }))
        .filter(({ date }) => Number.isFinite(date.getTime()))
        .sort: `rows .filter((row) => typeof row?.date === "string" && row.date) .map((row) => ({ row, date: new Date(/^\d{4}-\d{2}-\d{2}$/.test(row.date ?? "") ? row.date + "T00:00:00" : row.date ?? ""), })) .filter(({ date }) => Number.isFinite(date.getTime())) .sort((a, b)`
- `src/components/admin/DashboardStockCharts.tsx:162` — date.getTime: `date.getTime()`
- `src/components/admin/DashboardStockCharts.tsx:163` — a.date.getTime: `a.date.getTime()`
- `src/components/admin/DashboardStockCharts.tsx:163` — b.date.getTime: `b.date.getTime()`
- `src/components/admin/EmailCircularForm.tsx:102` — objectURLs.current.delete: `objectURLs.current.delete(url)`
- `src/components/admin/LegalDescriptionEditor.tsx:27` — import("@ckeditor/ckeditor5-build-classic").then(async ({ default: ClassicEditor }) => {
      if (cancelled) return;
      const editor = await ClassicEditor.create(source, { initialData: description, label });
      dispose = () => { void editor.destroy().catch(() => {}).finally(() => container.remove()); };
      if (cancelled) {
        dispose();
        return;
      }
      activeEditor.current = editor;
      if (showSource && editor.ui.view.toolbar.element) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "ck-button ck-source-btn btn btn-sm btn-light ms-1";
        button.textContent = "Source";
        button.onclick = () => setHTML(editor.getData());
        editor.ui.view.toolbar.element.appendChild(button);
      }
      setStatus("ready");
    }).catch: `import("@ckeditor/ckeditor5-build-classic").then(async ({ default: ClassicEditor }) => { if (cancelled) return; const editor = await ClassicEditor.create(source, { initialData: description, label }); dispose = () => { void editor.destroy().catch(() => {}).fina`
- `src/components/admin/LegalDescriptionEditor.tsx:41` — editor.getData: `editor.getData()`
- `src/components/admin/MemberDetails.tsx:138` — getAdminMemberData<Member>(new URLSearchParams({ kind, action: "detail", id }), controller.signal)
      .then((row) => setResult({ id, row }))
      .catch: `getAdminMemberData<Member>(new URLSearchParams({ kind, action: "detail", id }), controller.signal) .then((row) => setResult({ id, row })) .catch((error: Error) => { if (!controller.signal.aborted) setResult({ id, error: error.message }); })`
- `src/components/admin/MemberDetails.tsx:138` — getAdminMemberData<Member>(new URLSearchParams({ kind, action: "detail", id }), controller.signal)
      .then: `getAdminMemberData<Member>(new URLSearchParams({ kind, action: "detail", id }), controller.signal) .then((row) => setResult({ id, row }))`
- `src/components/admin/MemberDetails.tsx:138` — getAdminMemberData: `getAdminMemberData<Member>(new URLSearchParams({ kind, action: "detail", id }), controller.signal)`
- `src/components/admin/MemberFilters.tsx:27` — apiFetch<{ data?: unknown[] } | unknown[]>(path, { signal: controller.signal }).then((response) => {
      const rows = Array.isArray(response) ? response : response.data ?? [];
      const list = rows.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const record = row as Record<string, unknown>;
        const name = leadText(record.name);
        const id = leadText(record.id) || name;
        return id && name ? [{ id, name }] : [];
      });
      setLookup({ path, options: list });
    }).catch: `apiFetch<{ data?: unknown[] } | unknown[]>(path, { signal: controller.signal }).then((response) => { const rows = Array.isArray(response) ? response : response.data ?? []; const list = rows.flatMap((row) => { if (!row || typeof row !== "object") return []; con`
- `src/components/admin/MemberFilters.tsx:27` — apiFetch<{ data?: unknown[] } | unknown[]>(path, { signal: controller.signal }).then: `apiFetch<{ data?: unknown[] } | unknown[]>(path, { signal: controller.signal }).then((response) => { const rows = Array.isArray(response) ? response : response.data ?? []; const list = rows.flatMap((row) => { if (!row || typeof row !== "object") return []; con`
- `src/components/admin/MemberFilters.tsx:27` — apiFetch: `apiFetch<{ data?: unknown[] } | unknown[]>(path, { signal: controller.signal })`
- `src/components/admin/MemberListing.tsx:63` — event.currentTarget.getBoundingClientRect: `event.currentTarget.getBoundingClientRect()`
- `src/components/admin/MemberListing.tsx:89` — getAdminMemberData<Interest[]>(new URLSearchParams({ kind: "buyers", action: "sourcing", id }), controller.signal)
      .then(setResult).catch: `getAdminMemberData<Interest[]>(new URLSearchParams({ kind: "buyers", action: "sourcing", id }), controller.signal) .then(setResult).catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); })`
- `src/components/admin/MemberListing.tsx:89` — getAdminMemberData<Interest[]>(new URLSearchParams({ kind: "buyers", action: "sourcing", id }), controller.signal)
      .then: `getAdminMemberData<Interest[]>(new URLSearchParams({ kind: "buyers", action: "sourcing", id }), controller.signal) .then(setResult)`
- `src/components/admin/MemberListing.tsx:89` — getAdminMemberData: `getAdminMemberData<Interest[]>(new URLSearchParams({ kind: "buyers", action: "sourcing", id }), controller.signal)`
- `src/components/admin/MemberListing.tsx:139` — getAdminMemberData<string[]>(new URLSearchParams({ kind, action: "messages" }), controller.signal).then(setMessages).catch: `getAdminMemberData<string[]>(new URLSearchParams({ kind, action: "messages" }), controller.signal).then(setMessages).catch(() => {})`
- `src/components/admin/MemberListing.tsx:139` — getAdminMemberData<string[]>(new URLSearchParams({ kind, action: "messages" }), controller.signal).then: `getAdminMemberData<string[]>(new URLSearchParams({ kind, action: "messages" }), controller.signal).then(setMessages)`
- `src/components/admin/MemberListing.tsx:139` — getAdminMemberData: `getAdminMemberData<string[]>(new URLSearchParams({ kind, action: "messages" }), controller.signal)`
- `src/components/admin/MemberListing.tsx:150` — getAdminMemberData<MemberList>(new URLSearchParams(queryKey), controller.signal).then((data) => {
      setResult(data);
      setError("");
    }).catch((reason: Error) => {
      if (controller.signal.aborted) return;
      setResult(emptyResult);
      setError(reason.message);
    }).finally: `getAdminMemberData<MemberList>(new URLSearchParams(queryKey), controller.signal).then((data) => { setResult(data); setError(""); }).catch((reason: Error) => { if (controller.signal.aborted) return; setResult(emptyResult); setError(reason.message); }).finally((`
- `src/components/admin/MemberListing.tsx:150` — getAdminMemberData<MemberList>(new URLSearchParams(queryKey), controller.signal).then((data) => {
      setResult(data);
      setError("");
    }).catch: `getAdminMemberData<MemberList>(new URLSearchParams(queryKey), controller.signal).then((data) => { setResult(data); setError(""); }).catch((reason: Error) => { if (controller.signal.aborted) return; setResult(emptyResult); setError(reason.message); })`
- `src/components/admin/MemberListing.tsx:150` — getAdminMemberData<MemberList>(new URLSearchParams(queryKey), controller.signal).then: `getAdminMemberData<MemberList>(new URLSearchParams(queryKey), controller.signal).then((data) => { setResult(data); setError(""); })`
- `src/components/admin/MemberListing.tsx:150` — getAdminMemberData: `getAdminMemberData<MemberList>(new URLSearchParams(queryKey), controller.signal)`
- `src/components/admin/MemberListing.tsx:225` — getAdminMemberData: `getAdminMemberData<MemberList>(params)`
- `src/components/admin/ProductFields.tsx:50` — apiFetch<ProductRow[] | { data?: ProductRow[] }>(endpoint, { signal: controller.signal })
      .then((response) => {
        const rows = Array.isArray(response) ? response : response?.data;
        if (!Array.isArray(rows)) throw new Error("Invalid dropdown response");
        if (!controller.signal.aborted) setResult({
          endpoint,
          rows: rows.flatMap((row) => typeof row.id === "number" || typeof row.id === "string"
            ? [{ id: row.id, name: text(row[nameKey] ?? row.name ?? row.id) }]
            : []),
        });
      })
      .catch: `apiFetch<ProductRow[] | { data?: ProductRow[] }>(endpoint, { signal: controller.signal }) .then((response) => { const rows = Array.isArray(response) ? response : response?.data; if (!Array.isArray(rows)) throw new Error("Invalid dropdown response"); if (!contr`
- `src/components/admin/ProductFields.tsx:50` — apiFetch<ProductRow[] | { data?: ProductRow[] }>(endpoint, { signal: controller.signal })
      .then: `apiFetch<ProductRow[] | { data?: ProductRow[] }>(endpoint, { signal: controller.signal }) .then((response) => { const rows = Array.isArray(response) ? response : response?.data; if (!Array.isArray(rows)) throw new Error("Invalid dropdown response"); if (!contr`
- `src/components/admin/ProductFields.tsx:50` — apiFetch: `apiFetch<ProductRow[] | { data?: ProductRow[] }>(endpoint, { signal: controller.signal })`
- `src/components/admin/ProductKeywords.tsx:73` — apiFetch<LeadRecord[]>(`keywords/by-subcategory/${encodeURIComponent(category.id)}`, { signal: controller.signal }).then((rows) => {
      if (!Array.isArray(rows)) throw new Error("Invalid keyword response.");
      if (!controller.signal.aborted) setResult({ rows });
    }).catch: `apiFetch<LeadRecord[]>(\`keywords/by-subcategory/${encodeURIComponent(category.id)}\`, { signal: controller.signal }).then((rows) => { if (!Array.isArray(rows)) throw new Error("Invalid keyword response."); if (!controller.signal.aborted) setResult({ rows }); })`
- `src/components/admin/ProductKeywords.tsx:73` — apiFetch<LeadRecord[]>(`keywords/by-subcategory/${encodeURIComponent(category.id)}`, { signal: controller.signal }).then: `apiFetch<LeadRecord[]>(\`keywords/by-subcategory/${encodeURIComponent(category.id)}\`, { signal: controller.signal }).then((rows) => { if (!Array.isArray(rows)) throw new Error("Invalid keyword response."); if (!controller.signal.aborted) setResult({ rows }); })`
- `src/components/admin/ProductKeywords.tsx:73` — apiFetch: `apiFetch<LeadRecord[]>(\`keywords/by-subcategory/${encodeURIComponent(category.id)}\`, { signal: controller.signal })`
- `src/components/admin/ProductKeywords.tsx:132` — apiFetch: `apiFetch<LeadListResult>(\`keywords/server-side?${query}\`, { signal })`
- `src/components/admin/ProductKeywords.tsx:144` — apiFetch: `apiFetch<LeadRecord[]>("keywords?excludeItemSubCategories=false")`
- `src/components/admin/RegisteredMembers.tsx:52` — getAdminMemberData: `getAdminMemberData<MemberList>(query, signal)`
- `src/components/admin/RegisteredMembers.tsx:58` — getAdminMemberData: `getAdminMemberData<MemberList>(query, signal)`
- `src/components/admin/UnusedCategoryReports.tsx:44` — apiFetch: `apiFetch<LeadListResult>(\`${path}/server-side?${query}\`, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]), })`
- `src/components/admin/UnusedCategoryReports.tsx:66` — apiFetch: `apiFetch<LeadRecord[] | { data: LeadRecord[] }>(\`${path}?${query}\`, { signal: AbortSignal.timeout(20000) })`
- `src/lib/adminEnquiries.ts:42` — date.getTime: `date.getTime()`
- `src/lib/api.ts:20` — fetch: `fetch(url, { ...init, cache: init.cache ?? "no-store" })`
- `src/lib/localAdminFaqAuth.ts:6` — req.cookies.get: `req.cookies.get(adminSessionCookie)`
- `src/lib/localAdminFaqAuth.ts:9` — req.headers.get: `req.headers.get('origin')`
- `src/lib/localAdminFaqAuth.ts:10` — req.headers.get: `req.headers.get('sec-fetch-site')`
- `src/lib/localAdminFaqAuth.ts:14` — req.headers.get: `req.headers.get('host')`
- `src/lib/localContentNavigation.ts:38` — p.get: `p.get('page')`
- `src/lib/localContentNavigation.ts:38` — p.get: `p.get('limit')`
- `src/lib/localContentNavigation.ts:43` — new URL(url).searchParams.get: `new URL(url).searchParams.get('deleted')`
- `src/lib/localContentNavigation.ts:53` — nodes.get: `nodes.get(row.id)`
- `src/lib/localContentNavigation.ts:56` — nodes.get: `nodes.get(row.parent_id)`
- `src/lib/localContentWriteHttp.ts:12` — req.headers.get('content-type')?.toLowerCase().startsWith: `req.headers.get('content-type')?.toLowerCase().startsWith('application/json')`
- `src/lib/localContentWriteHttp.ts:12` — req.headers.get('content-type')?.toLowerCase: `req.headers.get('content-type')?.toLowerCase()`
- `src/lib/localContentWriteHttp.ts:12` — req.headers.get: `req.headers.get('content-type')`
- `src/lib/localContentWriteHttp.ts:13` — req.headers.get: `req.headers.get('content-length')`

## Remaining review batches (12 maximum each)
### BULK234
- `/admin/api/local/testimonials/images/${encodeURIComponent` — DYNAMIC_REVIEW

## Acceptance gates
- Dashboard counts & both graphs signed Admin HTTP 200 and valid JSON shape
- Sellers and inactive sellers real paginated data + counts
- Every Admin UI load/filter/modal dynamic request tested with signed cookie
- QA writes only against isolated QA DB/storage
- Legacy bridge still default-deny; no Express process
