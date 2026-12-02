# BULK215 Admin native action cutover

Two staged native GET mappings:
- GET /admin/enquiry-data?action=list&view=buyer
- GET /admin/menu-data?kind=shortcut

Four legacy GET fallbacks retained:
- GET /admin/enquiry-data?action=detail
- GET /admin/enquiry-data?action=open-detail
- GET /admin/management-data?kind=roles&action=export
- GET /admin/management-data?kind=sub_admin&action=list

Rollback: `SOURCEINDIA_BULK215_LEGACY_READS=1`
Buyer native read requires server-side `SOURCEINDIA_ADMIN_READ_API_TOKEN`. Authenticated response parity is NOT verified. No writes or external HTTP requests executed.
