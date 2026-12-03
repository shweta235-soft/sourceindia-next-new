# BULK222: Native account APIs and public enquiry components

- Updated 7 account adapters to use **direct Next.js native route handlers** in-process, with existing account response shaping and auth scope preserved.
- Updated 3 public enquiry/review modals and `accountEdit.ts` to fixed browser same-origin `/v2/api`.
- Generated native route manifest is derived from actual `src/app/v2/api` native handlers. It **excludes** legacy bridge and refuses absent required routes at install.
- No git worktree, npm ci, schema changes, DB writes, mail sends, test credentials, or authorized mutation probes.
- **NOT VERIFIED:** authenticated read response/role parity; successful QA write/upload behavior; production run; full codebase legacy-free (BULK223-225).
- No change to `src/lib/api.ts`, Admin route adapters, `src/proxy.ts`, or legacy bridge. Their cutovers remain BULK223–225.
