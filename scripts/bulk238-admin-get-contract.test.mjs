// BULK238 source contracts: 12 native GET routes; no writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';

const root=process.cwd();
const read=p=>readFileSync(join(root,p),'utf8');
const pairs=[
 ['sellers/count','localBulk170Sellers','bulk170SellerGet',"'count'"],
 ['sellers/server-side','localBulk170Sellers','bulk170SellerGet',"'server-side'"],
 ['buyers/count','localBulk168Buyers','bulk168Read',"'count'"],
 ['buyers/server-side','localBulk168Buyers','bulk168Read',"'server-side'"],
 ['signup/server-side','localBulk182Users','bulk182Users',"'server-side'"],
 ['enquiries/count','localBulk179Enquiries','bulk179Enquiries',"'count'"],
 ['enquiries/server-side','localBulk179Enquiries','bulk179Enquiries',"'grid'"],
 ['enquiries/filtered','localBulk179Enquiries','bulk179Enquiries',"'filtered'"],
 ['enquiries/chart','localBulk180EnquiriesReads','bulk180Read',"'chart'"],
 ['open_enquiries/count','localBulk178OpenEnquiries','bulk178OpenEnquiry',"'count'"],
 ['open_enquiries/server-side','localBulk178OpenEnquiries','bulk178OpenEnquiry',"'grid'"],
 ['products/count','localBulk188Products','productCount',null],
];
const router=read('src/lib/localBulk224NativeAdminGet.ts');

test('BULK238: 12 GET handlers exist and call the expected native service',()=>{
  assert.equal(pairs.length,12);
  for(const [path,service,fn,arg] of pairs){
    const src=`src/app/v2/api/${path}/route.ts`;
    assert.ok(existsSync(join(root,src)),`${path} exists`);
    const code=read(src);
    assert.match(code,/export\s+(?:async\s+)?function\s+GET\s*\(/,`${path} exports GET`);
    assert.ok(code.includes(`@/lib/${service}`),`${path} imports ${service}`);
    assert.ok(code.includes(`${fn}(`),`${path} delegates to ${fn}`);
    if(arg)assert.ok(code.includes(arg),`${path} correct read mode`);
    const declaration=`new RegExp("^${path}$")`;
    assert.equal(router.split(declaration).length-1,1,`${path} once in the signed GET dispatcher`);
    assert.ok(router.includes(`@/app/v2/api/${path}/route`),`${path} imports actual handler`);
  }
});

test('BULK238: signed dispatcher still requires session, rejects writes and fails closed',()=>{
  assert.ok(router.includes('readAdminSession('));
  assert.ok(router.includes("init.method.toUpperCase()!=='GET'"));
  assert.ok(router.includes("if(!route)return deny(503,'Native GET endpoint not registered')"));
});

test('BULK238: seller, buyer and signup paths retain Admin session protection',()=>{
  const seller=read('src/lib/localBulk170Sellers.ts');
  const buyer=read('src/lib/localBulk168Buyers.ts');
  const signup=read('src/lib/localBulk182Users.ts');
  assert.ok(seller.includes('if(sellerAdmin(req)===null)return sellerError(401'));
  assert.ok(buyer.includes('if(admin(req)===null)return error(401'));
  assert.ok(signup.includes('readAdminSession('));
});

test('BULK238: enquiries/count preserves SQL-safe all alias and response keys',()=>{
  const src=read('src/lib/localBulk179Enquiries.ts');
  assert.ok(src.includes('COUNT(*) AS \\`all\\`') || src.includes('COUNT(*) AS `all`'));
  assert.ok(src.includes("'total','all','status1'"));
});

test('BULK238: dashboard cookie gateway is not widened to /v2/api',()=>{
  const src=read('src/lib/adminDashboardFetch.ts');
  const gateway=read('src/app/admin/dashboard-native-data/route.ts');
  assert.ok(src.includes("'/admin/dashboard-native-data'"));
  assert.ok(src.includes("credentials:'same-origin'"));
  assert.ok(gateway.includes('readAdminSession('));
  assert.ok(gateway.includes('nativeAdminGet(request,nativePath'));
});