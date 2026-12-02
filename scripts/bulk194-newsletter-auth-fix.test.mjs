import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = path => readFileSync(join(process.cwd(), path), 'utf8');
const helper = read('src/lib/localBulk194NewsletterReadAccess.ts');
const count = read('src/app/v2/api/newsletter_histories/count/route.ts');
const server = read('src/app/v2/api/newsletter_histories/server-side/route.ts');
const legacy = read('src/lib/localBulk146NewsletterHistories.ts');

const entry = (src, handler) => {
  const body = src.match(/export\s+function\s+GET\(req:NextRequest\)\s*\{([^}]*)\}/)?.[1] || '';
  assert.ok(body, 'GET handler must exist');
  assert.match(src, /import\s*\{newsletterHistoryReadDenied\}\s*from\s*['"]@\/lib\/localBulk194NewsletterReadAccess['"]/);
  const gate = body.indexOf('newsletterHistoryReadDenied(req)');
  const query = body.indexOf(`${handler}(req)`);
  assert.ok(gate >= 0 && query > gate, 'auth check must precede legacy dispatch');
  assert.match(body, /if\(denied\)return denied;/);
};
test('both existing GET endpoints enforce admin boundary before DB handler', () => {
  entry(count, 'newsletterHistoriesCount');
  entry(server, 'newsletterHistoriesServerSide');
});
test('strong, timing-safe bearer token plus signed admin session', () => {
  assert.match(helper, /authorizedAdminFaq\(req\)/);
  assert.match(helper, /SOURCEINDIA_NEWSLETTER_HISTORY_READ_TOKEN/);
  assert.match(helper, /timingSafeEqual\(actual, expected\)/);
  assert.match(helper, /expected\.length >= 32/);
  assert.match(helper, /status: 401/);
  assert.match(helper, /'Cache-Control': 'private, no-store'/);
});
test('legacy database read contracts remain intact', () => {
  assert.match(legacy, /export async function newsletterHistoriesCount/);
  assert.match(legacy, /export async function newsletterHistoriesServerSide/);
  assert.match(legacy, /news_latter_histories/);
  assert.match(legacy, /totalRecords/);
  assert.doesNotMatch(legacy, /UPDATE\s+news_latter_histories|DELETE\s+FROM\s+news_latter_histories/);
});
test('read-only route files and helper do not implement write methods', () => {
  assert.doesNotMatch(count + server, /export\s+(?:async\s+)?function\s+(POST|PATCH|PUT|DELETE)/);
  assert.doesNotMatch(helper, /\b(?:INSERT INTO|UPDATE news_latter_histories|DELETE FROM)\b/);
});
