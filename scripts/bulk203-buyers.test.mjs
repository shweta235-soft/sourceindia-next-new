import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {compactBatchSizes,makeBatches} from './bulk203-master-cutover-audit.mjs';
const root=process.cwd();
const buyers=readFileSync(join(root,'src/lib/localBulk168Buyers.ts'),'utf8');
const legacyPath=join(root,'legacy/sourceindia-express/controllers/buyerController.js');
const legacy=existsSync(legacyPath)?readFileSync(legacyPath,'utf8'):'';
const target=['count','server-side','filtered','get-buyer-sourcing-interests','chart'];
const route=(name)=>readFileSync(join(root,`src/app/v2/api/buyers/${name}/route.ts`),'utf8');
test('five GET routes still delegate through existing admin-protected native helper',()=>{
 for(const name of target){
  const r=route(name);
  assert.match(r,/export async function GET\(/);
  assert.ok(r.includes(`bulk168Read(req,'${name}')`),name);
 }
 assert.match(buyers,/if\(admin\(req\)===null\)return error\(401/);
});
test('original Express Buyer controller documents all five contracts',()=>{
 if(!legacy) return; // fixture without archived Express files
 for(const name of ['getBuyerCount','getAllBuyerServerSide','getFilteredBuyers','getBuyerSourcingInterests','getBuyerChartData'])
  assert.ok(legacy.includes(`exports.${name} = async`),name);
});
test('Buyer count keeps six original keys and IST business-date semantics',()=>{
 for(const name of ['total','addedToday','statusActive','statusInactive','notApproved','deleted'])assert.ok(buyers.includes(name));
 assert.match(buyers,/timeZone:'Asia\/Kolkata'/);
 assert.match(buyers,/if\(which==='count'\)/);
});
test('server-side name and general search are combined in same OR group with ordered binds',()=>{
 assert.match(buyers,/const matchParts:string\[\]=\[\],matchBinds:string\[\]=\[\]/);
 assert.match(buyers,/if\(full\)\{matchParts\.push\(/);
 assert.match(buyers,/filterCond\.push\('\('\+matchParts\.join\(' OR '\)\+'\)'\)/);
 const fullPos=buyers.indexOf("if(full){matchParts.push(");
 const idPos=buyers.indexOf("const customerId=clean(q.get('customerId')");
 assert.ok(fullPos>=0&&fullPos<idPos,'full_name OR bind must precede customerId condition');
 assert.match(buyers,/filterBind:\[\.\.\.bind,\.\.\.added\]/);
});
test('server-side retains filteredRecords and pagination response fields',()=>{
 assert.match(buyers,/if\(which==='server-side'\)/);
 assert.match(buyers,/data,totalRecords:Number\(totalRow\[0\]/);
 assert.match(buyers,/filteredRecords:Number\(filteredRow\[0\]/);
 assert.match(buyers,/plan\.interest\)data=data\.filter/);
});
test('filtered route never silently drops records after 2000 and stays read-only',()=>{
 const portion=buyers.split("if(which==='filtered')")[1].split("if(which==='get-buyer-sourcing-interests')")[0];
 assert.match(portion,/LIMIT 25001/);
 assert.match(portion,/rows\.length>25000\)return error\(413/);
 assert.doesNotMatch(portion,/LIMIT 2000/);
 assert.doesNotMatch(portion,/\b(?:UPDATE|INSERT|DELETE)\s+(?:users|buyer_sourcing_interests)\b/i);
});
test('sourcing interest grouping has explicit large-result error and no 1000-row truncation',()=>{
 const portion=buyers.split("if(which==='get-buyer-sourcing-interests')")[1].split("if(which==='chart')")[0];
 assert.match(portion,/ORDER BY b\.item_category_id,b\.item_subcategory_id LIMIT 25001/);
 assert.match(portion,/rows\.length>25000\)return error\(413/);
 assert.match(portion,/grouped=new Map/);
 assert.doesNotMatch(portion,/LIMIT 1000/);
});
test('chart retains legacy Active/Inactive/NotApproved/Deleted/Total and finite date guard',()=>{
 const portion=buyers.split("if(which==='chart')")[1].split("return error(404,'No matching route.')")[0];
 for(const name of ['Active','Inactive','NotApproved','Deleted','Total'])assert.ok(portion.includes(name));
 assert.match(portion,/3660/);
 assert.match(portion,/SUM\(is_delete=1\)/);
});
test('previous Buyers writes remain implemented and QA guarded',()=>{
 assert.match(buyers,/export async function bulk168Write\(/);
 assert.match(buyers,/BULK168_BUYER_WRITES_ENABLED/);
 assert.match(buyers,/I_ACCEPT_QA_WRITES/);
});
test('BULK204+ plan groups 83 candidates into 10-12 operations per batch',()=>{
 const sizes=compactBatchSizes(83);
 assert.equal(sizes.reduce((a,b)=>a+b,0),83);
 assert.ok(sizes.every(x=>x>=10&&x<=12));
 const rows=Array.from({length:83},(_,i)=>({score:10,module:'sample',method:'GET',path:`/v2/api/sample/${i}`,flags:['REVIEW']}));
 const batches=makeBatches(rows);
 assert.equal(batches[0].id,'BULK204');assert.equal(batches.at(-1).id,'BULK210');
 assert.ok(batches.every(x=>x.route_count>=10&&x.route_count<=12));
});
test('audit script is source-only and does not remove proxy or fetch endpoints',()=>{
 const s=readFileSync(join(root,'scripts/bulk203-master-cutover-audit.mjs'),'utf8');
 assert.match(s,/sourceFlags\(body\)/);
 assert.match(s,/frontendDependencies\(ROOT\)/);
 assert.match(s,/scanBackendFiles\(ROOT/);
 assert.doesNotMatch(s,/await\s+fetch\(/);
 assert.doesNotMatch(s,/unlinkSync|rmSync|renameSync/);
});
