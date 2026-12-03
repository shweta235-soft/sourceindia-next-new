# BULK230 — Public Listing Browser Acceptance

This is a read-only browser regression batch. **No source changes**, schema changes, uploads, email sends, authorized writes, package installation, git worktrees, or legacy Express server.

## Pages

- `GET /categories`: native category array, `.categoryMainTitle` and Explore links rendered, no load-error alert.
- `GET /company-list`: seller cards + total match native GET, list/grid toggle, page-2 scroll and A-Z sort.
- `GET /buyer-list`: buyer cards + total match native GET, list/grid toggle, page-2 scroll and Buyer Item Category selection (if available).
- `GET /trading-list`: trading cards + total match native GET, list/grid toggle, page-2 scroll and Trading Sourcing Interest selection (if available).

The browser test uses a fresh temporary profile in an installed Microsoft Edge or Chrome via the built-in Chrome DevTools Protocol. Does not install Playwright, npm packages, browsers, or use remote Express. `BULK230_BROWSER_PATH` can point to an existing Edge/Chrome binary. Missing browser or dropdown IDs produce FAIL/SKIP, not a false PASS. The browser acceptance checks actual DOM, client fetches, sorting, view toggle, infinite scroll and bridge-disabled responses; native HTTP checks are separate.

## Commands

Run the downloaded PowerShell installer from project root, then start `npm run dev` (or `npm run start` for built production). In another terminal:

```powershell
node --test scripts/bulk230-contract.test.mjs
node scripts/check-bulk230-http.mjs
node scripts/check-bulk230-browser.mjs
node scripts/compare-bulk230-readonly.mjs
npm run build
```

Live logs: `migration/reports/bulk230-browser-live.{json,md}`. The scripts use `BULK230_NEXT_ORIGIN` if set, otherwise `http://127.0.0.1:3000`.

**Acceptance limits:** Public anonymous browser behavior only. Does not certify logged-in Buyer/Seller/Admin parity, write APIs, production DB correctness or original React visual parity. The final bridge-closeout candidates remain to be audited.