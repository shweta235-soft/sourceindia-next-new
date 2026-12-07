import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read=(relative)=>readFileSync(join(process.cwd(),relative),'utf8');
const page=read('src/app/admin/(protected)/dashboard/page.tsx');
const table=read('src/components/admin/DashboardTable.tsx');
const charts=read('src/components/admin/DashboardStockCharts.tsx');
const gateway=read('src/app/admin/dashboard-native-data/route.ts');
const native=read('src/lib/localBulk224NativeAdminGet.ts');
const helper=read('src/lib/adminDashboardFetch.ts');

test('BULK237: dashboard stats delay initial I/O and keep cleanup',()=>{
  assert.match(page,/queueMicrotask\(\(\) => \{\s*if \(controller\.signal\.aborted\) return;\s*const requests = endpoints\.map/);
  assert.match(page,/return \(\) => controller\.abort\(\)/);
  assert.match(page,/Promise\.allSettled\(requests\)/);
});
test('BULK237: dashboard tables skip discarded initial I/O and keep cleanup',()=>{
  assert.match(table,/queueMicrotask\(\(\) => \{\s*if \(controller\.signal\.aborted\) return;\s*void load\(/);
  assert.match(table,/return \(\) => controller\.abort\(\)/);
  assert.match(table,/if \(!controller\.signal\.aborted\) setResponse/);
});
test('BULK237: chart requests skip discarded effect and retain chart cleanup',()=>{
  assert.match(charts,/queueMicrotask\(\(\) => \{\s*if \(controller\.signal\.aborted\) return;\s*void renderChart\(\)/);
  assert.match(charts,/controller\.abort\(\)/);
  assert.match(charts,/chart\?\.clear\(\)/);
});
test('BULK237: auth boundaries and prior correct count bindings unchanged',()=>{
  assert.ok(gateway.includes('readAdminSession('));
  assert.ok(native.includes('readAdminSession('));
  assert.ok(helper.includes("credentials:'same-origin'"));
  assert.ok(page.includes('field:"items",href:"/admin/new_items"'));
  for(const name of ['item_category/count','item_sub_category/count','items/count']) {
    assert.ok(native.includes(`new RegExp("^${name}$")`));
    assert.ok(gateway.includes(`'${name}'`));
  }
});
test('BULK237: microtask scheduling discards first cleanup without launching network', async()=>{
  let launched=0;
  function mount(){
    const c=new AbortController();
    queueMicrotask(()=>{if(c.signal.aborted)return;launched++;});
    return ()=>c.abort();
  }
  const cleanup=mount();
  cleanup();
  const cleanupSecond=mount();
  await Promise.resolve();
  assert.equal(launched,1);
  cleanupSecond();
});