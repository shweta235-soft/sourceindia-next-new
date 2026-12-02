# BULK211 — Admin frontend native cutover (part 2)

Static source/contract audit only. No authenticated live response parity performed.

| Admin route | Native handlers | Remote compatibility | Decision |
|---|---|---|---|
| site-settings-data | localBulk136Settings | Yes | Native private settings read when server private token is provisioned; legacy read fallback only without token |
| submission-data | localBulk115Location | Yes | Native states/cities options; records and exports preserve legacy compatibility |
| support-data | None | Yes | No cutover: protected tickets + categories require authorized native session mapping |
| user-activity-data | localBulk148UserActivity | No | Native count/detail/list/export via in-process modules |
| user-history-data | localBulk115Location | Yes | Native country/state/city options; signup list/export preserve legacy compatibility |

BULK210 pending: enquiry-data, mail-history-data, management-data, member-data, menu-data, report-data

Unchanged: src/lib/asset.ts; src/lib/localBulk121TicketWriteBridge.ts; src/lib/localLegacyExpressBridge.ts; src/lib/adminSession.ts.

BULK212 candidate: resolve authenticated native mappings for enquiry-data, mail-history-data, management-data, member-data, menu-data, report-data. Do not disable bridges without authorized end-to-end parity.
