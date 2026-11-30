/** BULK146: read-only native grid smoke, independent of broken legacy Sequelize model. */
const root = process.env.BULK146_URL || 'http://localhost:3000';
const paths = [
  '/v2/api/newsletter_histories/server-side?page=1&limit=10&sortBy=id&sort=DESC',
  '/v2/api/newsletter_histories/server-side?page=1&limit=10&sortBy=id&sort=DESC&newsLatter_id=1',
];
let passed=0, failed=0;
for (const path of paths) {
  try {
    const r=await fetch(root+path,{signal:AbortSignal.timeout(15000)});
    const body=await r.json();
    const valid=r.status===200 && Array.isArray(body.data) && Number.isFinite(Number(body.totalRecords)) && Number.isFinite(Number(body.filteredRecords));
    if (!valid) throw new Error(`HTTP ${r.status}: ${JSON.stringify(body).slice(0,800)}`);
    console.log('PASS native grid',path,'rows='+body.data.length);
    passed++;
  } catch(e) { console.error('FAIL native grid',path,e.message);failed++; }
}
console.log(`BULK146 NATIVE GRID RESULTS: PASS=${passed} FAIL=${failed} TOTAL=${paths.length}`);
if(failed) process.exitCode=1;