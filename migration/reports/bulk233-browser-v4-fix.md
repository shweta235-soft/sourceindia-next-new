# BULK233 v4 — Headless Admin browser launch repair

Scope: Browser-audit launcher only; no src/, authentication, API, SQL or DB changes.
Browser launcher now retries installed Edge/Chrome and both headless modes, without disabling sandbox; startup failure reports process exit diagnostics.
Authenticated 8/8 Admin API HTTP checks were already confirmed by user. Runtime browser acceptance is **pending** until the browser runner visits static Admin pages successfully.
If the browser still cannot launch, set BULK233_BROWSER_PATH to a trusted installed Edge/Chrome executable and rerun. Check migration/reports/bulk233-admin-browser-live.md.