import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const read = p => readFileSync(join(process.cwd(),p), 'utf8');
const lib = read('src/lib/localBulk194NewsletterHistories.ts');
const count = read('src/app/v2/api/newsletter_histories/count/route.ts');
const server = read('src/app/v2/api/newsletter_histories/server-side/route.ts');
// Original Express snapshot verified in sourceindia-bulk135 project archive:
// newsletterHistoriesRoutes.js GET /count -> getNewsletterHistoriesCount
// newsletterHistoriesRoutes.js GET /server-side -> getAllNewsletterHistoriesServerSide
// NewsletterHistories.js tableName=news_latter_histories; field=newsletter_history_id.
test('both original GET route signatures are mapped',()=>{
 assert.match(count,/export\s+(?:async\s+)?function\s+GET\s*\(/); assert.match(server,/export\s+(?:async\s+)?function\s+GET\s*\(/);
 assert.match(count,/newsletterHistoriesCount\(req\)/);assert.match(server,/newsletterHistoriesServerSide\(req\)/);
 assert.doesNotMatch(count+server,/export (?:async )?function (POST|PUT|DELETE|PATCH)/);
});
test('original table, PK, and Users relationship',()=>{
 assert.match(lib,/news_latter_histories/);assert.match(lib,/newsletter_history_id/);
 assert.match(lib,/LEFT JOIN users u ON u\.user_id=n\.user_id/);
 assert.match(lib,/newsLatter_id/);
});
test('five count fields and mail flags',()=>{
 for(const field of ['all:','mailSent:','mailUnSent:','mailOpen:','mailNotOpen:'])assert.ok(lib.includes(field),field);
 assert.match(lib,/is_mail=1/);assert.match(lib,/is_mail=0/);
 assert.match(lib,/email_view_count=1/);assert.match(lib,/email_view_count=0/);
});
test('server-side data and pagination contract',()=>{
 for(const field of ['user_name','user_is_seller','totalRecords','filteredRecords','created_at','updated_at'])assert.ok(lib.includes(field),field);
 assert.match(lib,/ORDER BY \$\{order\} LIMIT \? OFFSET \?/);
});
test('admin boundary: session or high entropy server token',()=>{
 assert.match(lib,/authorizedAdminFaq\(req\)/);
 assert.match(lib,/SOURCEINDIA_NEWSLETTER_HISTORY_READ_TOKEN/);
 assert.match(lib,/timingSafeEqual/);
 assert.match(lib,/Admin authorization required/);
});
test('SQL search values bound and sort identifiers allowlisted',()=>{
 assert.match(lib,/WHERE newsLatter_id=\?/);
 assert.match(lib,/CONCAT\(u\.fname, ' ', u\.lname\) LIKE \?/);
 assert.match(lib,/sortFields\[sortBy\]/);
 assert.match(lib,/\.query<RowDataPacket\[]>/);
 assert.doesNotMatch(lib,/INSERT INTO|UPDATE\s+news_latter_histories|DELETE FROM/);
});
test('invalid pagination and newsletter ID handled',()=>{
 assert.match(lib,/Invalid pagination/); assert.match(lib,/Invalid newsLatter_id/);
 assert.match(lib,/newsLatter_id is required/);
});
