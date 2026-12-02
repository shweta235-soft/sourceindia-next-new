# BULK219: Admin submissions native reads (7 actions, 1 retained)

Reuses existing native read-only Contacts, Emails and Membership Plan modules.

| Original Admin GET action | Cutover |
|---|---|
| `/admin/submission-data?kind=contacts` | `gridContacts` |
| `/admin/submission-data?kind=contacts&action=export` | `listContacts` (is_delete kept) |
| `/admin/submission-data?kind=emails` | `emailsServerSide` |
| `/admin/submission-data?kind=emails&action=detail&id=1` | `getEmail` |
| `/admin/submission-data?kind=membership_plan` | `membershipPlanServerSide` |
| `/admin/submission-data?kind=membership_plan&action=detail&id=1` | `getMembershipPlan` |
| `/admin/submission-data?kind=membership_plan&action=export` | `listMembershipPlans`, bounded at 25,000 |
| `/admin/user-history-data?action=list` | Legacy fallback retained: `state_data`, `city_data` and step-filter parity unknown |

Safety: no DB mutations, no original React edits, no npm ci, no git worktree, no media or legacy bridge changes. Existing Admin cookie checked twice. The original submission adapter fallback remains, including explicit `SOURCEINDIA_BULK219_LEGACY_READS=1` rollback. A native 5xx error falls through to legacy only if existing configured base is available.

Test scope: static contracts and anonymous HTTP 401. Authenticated UI response parity and Express comparison remain pending.
