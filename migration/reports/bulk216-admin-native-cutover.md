# BULK216 Admin native composite GET cutover

- GET /admin/enquiry-data?action=detail
- GET /admin/enquiry-data?action=open-detail
- GET /admin/management-data?kind=roles&action=export
- GET /admin/management-data?kind=sub_admin&action=list

Static read-only mappings. Authenticated response parity NOT VERIFIED. Native failures retain legacy GET fallback when configured.
Rollback: `SOURCEINDIA_BULK216_LEGACY_READS=1`
