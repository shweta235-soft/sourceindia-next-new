import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const load = (path) => readFileSync(join(root, path), 'utf8');
const source = load('src/lib/localBulk179Enquiries.ts');

test('BULK235: enquiries SQL aliases reserved ALL safely inside TS template literal', () => {
  const quote = '\\' + '`';
  assert.ok(source.includes('async function counts(){'));
  assert.ok(source.includes('COUNT(*) AS ' + quote + 'all' + quote + ','));
  assert.ok(!source.includes('COUNT(*) AS all,'));
});

test('BULK235: enquiries count response preserves existing JSON contract', () => {
  assert.ok(source.includes("'total','all','status1','status2','status0','getPublic','getApprove','getNotApprove'"));
  const route = load('src/app/v2/api/enquiries/count/route.ts');
  assert.ok(route.includes("bulk179Enquiries(request,'count')"));
});

test('BULK235: previously passing count routes remain wired to original handlers', () => {
  assert.ok(load('src/app/v2/api/item_category/count/route.ts').includes('countCategories()'));
  assert.ok(load('src/app/v2/api/item_sub_category/count/route.ts').includes('count()'));
  assert.ok(load('src/app/v2/api/items/count/route.ts').includes("itemsRead(req,'count')"));
});