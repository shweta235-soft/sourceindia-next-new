# BULK213 Admin native read cutover

Changed adapters: src/app/admin/enquiry-data/route.ts, src/app/admin/mail-history-data/route.ts, src/app/admin/management-data/route.ts, src/app/admin/menu-data/route.ts, src/app/admin/report-data/route.ts

Native actions: enquiry-data?action=counts; mail-history-data?action=list|detail; management-data?kind=sub_admin&action=options; menu-data?kind=front; report-data?action=options&source=states|cities

Other actions retain existing remote behavior. Authenticated parity is NOT verified.
