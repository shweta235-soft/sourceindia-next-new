/** Structural review of 12 audited methods. NOT authenticated or DB behavioral parity. */
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {expected,key,routeFile} from './bulk205-contract.mjs';
const auditPath='migration/reports/bulk203-master-cutover-audit.json';
if(!existsSync(auditPath))throw Error(`Missing ${auditPath}; run BULK203 audit first.`);
const audit=JSON.parse(readFileSync(auditPath,'utf8'));
if(audit.total_original!==516)throw Error('Inventory changed: expected exactly 516 original registrations.');
const batch=audit.batches?.find(v=>v.id==='BULK205');
if(!batch||batch.routes?.length!==12)throw Error('BULK205 audited batch absent or not 12 routes.');
const seen=batch.routes.map(key),contract=expected.map(([method,path])=>`${method} ${path}`);
if(seen.some((v,i)=>v!==contract[i]))throw Error('BULK205 audited routes differ from verified plan; refusing review.');
const rows=[];
for(const route of batch.routes){
 const file=routeFile(route.path);
 if(!existsSync(file))throw Error(`Missing native route file: ${file}`);
 const body=readFileSync(file,'utf8');
 if(!new RegExp(`\\bexport\\s+(?:(?:async)\\s+)?(?:function|const|\\{)\\s*${route.method}\\b`).test(body))
  throw Error(`Missing exported ${route.method} method in ${file}`);
 rows.push({method:route.method,path:route.path,module:route.module,source:file,static_export:'PRESENT',behavioral_parity:'NOT_VERIFIED',write_execution:'NONE'});
}
const required=['src/lib/localBulk175Categories.ts','src/lib/localBulk161ItemSubcategory.ts','src/lib/localBulk162ItemSubcategoryWrites.ts','legacy/sourceindia-express/routes/categoriesRoutes.js','legacy/sourceindia-express/routes/itemSubCategoryRoutes.js'];
for(const file of required)if(!existsSync(file))throw Error(`Missing expected source: ${file}`);
const out={bulk:'BULK205',routes_reviewed:rows.length,read_routes:rows.filter(r=>r.method==='GET').length,write_routes:rows.filter(r=>r.method!=='GET').length,summary:'Static native route exports checked, authenticated/DB parity not established.',write_policy:'No mutating HTTP; original QA-only gates unchanged.',source:'bulk203-master-cutover-audit.json',rows};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk205-review.json',JSON.stringify(out,null,2)+'\n');
writeFileSync('migration/reports/bulk205-review.md',['# BULK205: Categories + Item Subcategory', '',`Structural exports present: ${rows.length}/12`,`GET methods: ${out.read_routes}; write methods: ${out.write_routes} (not executed)`, '',...rows.map(r=>`- ${r.method} \`${r.path}\` — native export present; behavioral parity unverified`),'','No React, DB/schema/data, uploads, email or writes changed.','Do not disable legacy Express bridge based on this report.'].join('\n')+'\n');
console.log(`BULK205 STRUCTURAL REVIEW: ${rows.length}/12 method-path exports present; ${out.read_routes} GET; ${out.write_routes} write (not executed).`);
console.log('Reports: migration/reports/bulk205-review.{json,md}');
const next=audit.batches?.find(x=>x.id==='BULK206');
if(next){console.log(`NEXT BULK206 (${next.routes.length} candidate operations):`);for(const r of next.routes)console.log(`  ${r.method} ${r.path}`);}
