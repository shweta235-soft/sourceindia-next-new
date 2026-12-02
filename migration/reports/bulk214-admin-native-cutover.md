# BULK214 Admin native read cutover

## 4 staged native GET mappings
- GET /admin/enquiry-data?action=list&view=dashboard
- GET /admin/management-data?kind=roles&action=list
- GET /admin/member-data?kind=buyers&action=detail
- GET /admin/member-data?kind=sellers&action=detail

## 6 mappings preserved on legacy GET
- GET /admin/enquiry-data?action=detail
- GET /admin/enquiry-data?action=open-detail
- GET /admin/enquiry-data?action=list&view=buyer
- GET /admin/management-data?kind=roles&action=export
- GET /admin/management-data?kind=sub_admin&action=list
- GET /admin/menu-data?kind=shortcut

Set `SOURCEINDIA_BULK214_LEGACY_READS=1` to use the existing read adapters. Authenticated/live parity is NOT verified.
