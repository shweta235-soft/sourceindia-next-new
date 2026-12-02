// Read-only source-level evidence report for two Buyers GETs.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const module=readFileSync('src/lib/localBulk202BuyersRead.ts','utf8');
const paths=['GET /v2/api/buyers/','GET /v2/api/buyers/:id'];
if(!module.includes('START TRANSACTION READ ONLY')||!module.includes('company_file_name')||!module.includes('readAdminSession'))throw Error('Required contract evidence missing');
const report={batch:'BULK202',routes:paths,contract_evidence:{list_order:'user_id ASC',list_filter:'is_seller=0',list_limit:'explicit 413 above 25000 (not silent truncation)',detail_lookup:'user_id; original finds any user id',location_names:true,image_filenames:true,company_metadata:true,admin_only:true,omits_credentials:true},limitations:['Behavioral parity requires authorized read-only HTTP comparison on matching snapshot databases','Original Sequelize includes credentials: intentional privacy difference','Original company Categories association lacks verified model mapping; category_name not claimed','A list larger than 25000 returns 413, unlike unbounded Express','Server-side GET and other Buyers routes are untouched'],behavioral_parity_verified:0};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk202-buyers-read-review.json',JSON.stringify(report,null,2)+'\n');
writeFileSync('migration/reports/bulk202-buyers-read-review.md',`# BULK202 Buyers read review\n\nRoutes: ${paths.join(', ')}\n\n- No write methods changed.\n- List: is_seller=0, id ascending, read-only chunked snapshot; explicit 413 above 25000.\n- Detail: user id, company columns, locations, image filename lookups, linked activity and membership names.\n- Credentials intentionally omitted.\n- **0/2 behavioral parity verified:** run authorized localhost comparison separately.\n- Category association and complete legacy model field parity still require QA review.\n`);
console.log('BULK202 READ REVIEW: 2 GET routes patched; no writes; 0/2 live behavioral parity verified.');
console.log('Report: migration/reports/bulk202-buyers-read-review.{json,md}');
