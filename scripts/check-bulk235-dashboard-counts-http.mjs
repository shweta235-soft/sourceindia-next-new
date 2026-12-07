// Read-only smoke test. Start `npm run dev` in a separate terminal first.
// Optional: BULK235_NEXT_URL=http://localhost:3000 (PowerShell env var)
const base = (process.env.BULK235_NEXT_URL || 'http://localhost:3000').replace(/\/$/, '');
const checks = [
  ['item_category/count', ['total']],
  ['item_sub_category/count', ['total']],
  ['items/count', ['categories', 'subCategories', 'itemCategories', 'itemSubCategories', 'items']],
  ['enquiries/count', ['total', 'all', 'status1', 'status2', 'status0', 'getPublic', 'getApprove', 'getNotApprove']],
];
let passed = 0;
for (const [route, keys] of checks) {
  const url = `${base}/v2/api/${route}`;
  try {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    const body = await response.json();
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${JSON.stringify(body).slice(0, 200)}`);
    for (const key of keys) {
      if (typeof body[key] !== 'number' || !Number.isFinite(body[key]) || body[key] < 0) {
        throw new Error(`invalid or missing numeric field: ${key}`);
      }
    }
    passed++;
    console.log(`PASS ${route}: 200 + expected shape`);
  } catch (error) {
    console.error(`FAIL ${route}: ${error.message}`);
  }
}
console.log(`BULK235 READ-ONLY GET: PASS=${passed} FAIL=${checks.length - passed} TOTAL=${checks.length}`);
if (passed !== checks.length) process.exitCode = 1;