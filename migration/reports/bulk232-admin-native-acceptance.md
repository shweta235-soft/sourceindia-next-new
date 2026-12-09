# BULK232 — signed Admin GET acceptance (read-only)

The installer creates **tests only**. No source edits, database writes, email sends, uploads, or external Express forwarding.

- 11 signed Admin GET paths, from BULK231 acceptance plan
- 8 paginated grid checks, 1 menu object, 1 options array, 1 private settings object
- Anonymous 401 boundary checks and optional signed-session response-shape checks
- Admin session cookie is entered locally through a hidden PowerShell prompt (`-RunAuthenticated`); it is never written to disk, Git, logs, or reports
- HTTP target strictly restricted to loopback (`localhost` or `127.0.0.1`)
- Bridge remains default-deny and native GET dispatcher is checked statically

## Known limitations

- Passing 11 GET checks does not prove every Admin action, authenticated parity with Express, authorization scope per role, source database consistency or browser rendering.
- Anonymous 401 checks do not prove successful authenticated queries.
- Private native handler tokens or database connectivity issues will be visible as HTTP 502/503, not bypassed.
- Use only a short-lived local development Admin session. Do not paste credentials into a chat or commit them.