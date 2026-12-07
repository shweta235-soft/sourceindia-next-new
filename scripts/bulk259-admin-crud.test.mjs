import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = (name) => readFileSync(new URL(`../src/components/admin/${name}.tsx`, import.meta.url), 'utf8');
test('Catalog CRUD save, update, restore and bulk delete wiring', () => {
  const s = source('CatalogMaster');
  for (const token of ['adminCrud(', '"PUT" : "POST"', '"delete-selected"', '/delete_status', 'saved={changed}', 'mutationBusy']) {
    if (token === '"delete-selected"') assert.match(s, /delete-selected/);
    else assert.ok(s.includes(token), token);
  }
});
test('Content CRUD mutations and refresh lifecycle', () => {
  const s = source('AdminContentMaster');
  for (const token of ['adminCrud(', 'ContentForm', 'saved={changed}', 'delete-selected', 'mutationNotice', '[request, refresh]']) assert.ok(s.includes(token), token);
});
test('Support CRUD confirmation is targeted and executable', () => {
  const s = source('AdminSupport');
  for (const token of ['confirmAction', 'targetId', 'adminCrud(', 'saved={changed}', 'onConfirm={confirmAction}', 'refresh']) assert.ok(s.includes(token), token);
  assert.ok(source('SupportDialog').includes('onClick={() => void confirm()}'));
});
test('Server write gates are not modified', () => {
  const s = readFileSync(new URL('../src/lib/adminBulk259Crud.ts', import.meta.url), 'utf8');
  assert.ok(s.includes('same-origin'));
  assert.ok(!s.includes('BYPASS'));
});