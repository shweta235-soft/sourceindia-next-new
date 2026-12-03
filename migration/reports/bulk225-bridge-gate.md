# BULK225 — Default-deny legacy Express bridge

Status: bridge source gated by default; **100% native migration NOT yet certified**.

Master flag `SOURCEINDIA_LEGACY_BRIDGE_ENABLED` is absent/0 by default. Enabling it alone cannot bypass the existing production, write, ticket or side-effectful GET gates. Do not enable on production.

## Patched files
- `src/app/v2/api/[...legacy]/route.ts`
- `src/lib/localLegacyExpressBridge.ts`
- `src/lib/localBulk121TicketWriteBridge.ts`

## Verification
- Contract tests: PASS on local source
- Source inventory generated and not silently treated as response parity
- Production build and seven-method bridge-off HTTP check: USER RUN REQUIRED
- Authenticated Admin/Buyer/Seller, media and isolated QA writes: PENDING

See `bulk225-full-src-closeout.md` for individual source references and acceptance checklist.
