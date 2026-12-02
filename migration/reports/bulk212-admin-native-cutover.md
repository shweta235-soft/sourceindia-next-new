# BULK212 Admin Native Cutover

Member route: patched

## Native GET mappings
- Sellers messages -> bulk170SellerGet(with-messages)
- Buyer sourcing interests -> bulk168Read(get-buyer-sourcing-interests)

## Preserved legacy adapters
- enquiry-data
- mail-history-data
- management-data
- menu-data
- report-data
- member-data list/detail

Auth and QA write guards unchanged. No authenticated/live parity claim.
