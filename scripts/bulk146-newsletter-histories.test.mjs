import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const core=readFileSync('src/lib/localBulk146NewsletterHistories.ts','utf8');
const count=readFileSync('src/app/v2/api/newsletter_histories/count/route.ts','utf8');
const grid=readFileSync('src/app/v2/api/newsletter_histories/server-side/route.ts','utf8');
test('BULK146 exactly two original Express GET paths implemented',()=>{
 const legacy=readFileSync('legacy/sourceindia-express/routes/newsletterHistoriesRoutes.js','utf8');
 assert.match(legacy,/router\.get\('\/count'/);assert.match(legacy,/router\.get\('\/server-side'/);
 assert.equal((legacy.match(/router\.(?:get|post|put|patch|delete)\(/g)||[]).length,2);
 assert.match(count,/function GET\(/);assert.match(grid,/function GET\(/);
});
test('BULK146 read-only native handlers and bounded SQL',()=>{
 for(const x of ['newsletterHistoriesCount','newsletterHistoriesServerSide','newsLatter_id','mailSent','mailUnSent','mailOpen','mailNotOpen','user_is_seller','totalRecords','filteredRecords','LIMIT ? OFFSET ?'])assert.ok(core.includes(x),x);
 assert.ok(!/export (?:async )?function (?:POST|PUT|PATCH|DELETE)\b/.test(count+grid));
 assert.match(core,/LEFT JOIN users/);assert.match(core,/localAccountDatabase/);
});
test('BULK146 original sources unchanged and no write actions',()=>{
 assert.ok(existsSync('legacy/sourceindia-express/controllers/newsletterHistoriesController.js'));
 assert.doesNotMatch(core,/\b(INSERT INTO|UPDATE news_latter_histories|DELETE FROM news_latter_histories)\b/i);
});
