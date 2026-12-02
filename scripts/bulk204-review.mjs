/** BULK204: 12 worklist candidates, evidence-based review only. No DB/HTTP. */
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
const source='migration/reports/bulk203-master-cutover-audit.json';
if(!existsSync(source))throw Error('BULK203 master audit JSON missing.');
const report=JSON.parse(readFileSync(source,'utf8'));
const batch=report.batches?.find(b=>b.id==='BULK204');
if(!batch||batch.routes?.length!==12)throw Error('Expected 12 original BULK204 candidates missing; stop.');
const fixed=['GET /v2/api/categories/category-item'];
const rows=batch.routes.map(r=>({...r,review_status:fixed.includes(`${r.method} ${r.path}`)?'TARGETED_NATIVE_READ_FIX':'PRESERVED_PENDING_AUTHENTICATED_PARITY'}));
const out={bulk:'BULK204',reviewed_routes:rows.length,confirmed_read_fixes:fixed,write_policy:'QA-only; no write tests',rows,
 caution:'Static scan review does not establish 516/516 behavioral parity. Do not remove the legacy bridge yet.'};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk204-review.json',JSON.stringify(out,null,2)+'\n');
const md=['# BULK204 Buyers + Categories: 12-operation review','',
 'Changes: native Categories `category-item?is_home=1` filter; `item-category` already nested correctly and preserved.','',
 'Buyers methods and Categories PUT/DELETE remain unchanged; QA write verification deferred.','',
 ...rows.map(r=>`- ${r.method} ${r.path} — ${r.review_status}`),'',
 'No HTTP, DB writes, emails, file uploads or original React edits.','',
 '**Next**: BULK205 from latest BULK203 batch list (do not invent an order).'];
writeFileSync('migration/reports/bulk204-review.md',md.join('\n')+'\n');
console.log('BULK204 REVIEW: 12 routes; 1 confirmed category GET fix; 11 preserved/pending authorized parity.');
const next=report.batches?.find(b=>b.id==='BULK205');
if(next){console.log('NEXT BULK205:',next.routes.length,'candidate method/paths');for(const r of next.routes)console.log(`  ${r.method} ${r.path}`);}
