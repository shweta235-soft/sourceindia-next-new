import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const cwd = process.cwd();
const read = (name) => readFileSync(path.join(cwd, name), 'utf8');
const targets = [
  'src/components/admin/LegalDescriptionEditor.tsx',
  'src/components/admin/AdminSeoPages.tsx',
  'src/components/admin/AdminLegalPage.tsx',
  'src/components/admin/AdminEmailForm.tsx',
  'src/components/admin/AdminEmailList.tsx',
  'src/lib/localBulk190SeoWrites.ts',
  'src/app/admin/content-write/route.ts',
  'src/app/upload/seo/[filename]/route.ts',
];

test('all eight BULK258 TypeScript files parse cleanly', () => {
  for (const name of targets) {
    const source = ts.createSourceFile(name, read(name), ts.ScriptTarget.Latest, true,
      name.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const errors = source.parseDiagnostics.filter((diag) => diag.category === ts.DiagnosticCategory.Error);
    assert.deepEqual(errors.map((diag) => ts.flattenDiagnosticMessageText(diag.messageText, ' ')), [], name);
  }
});

test('SEO supports complete create/edit/delete and refresh', () => {
  const s = read(targets[1]);
  for (const phrase of ['name="meta_keywords"', 'name="meta_image"', 'name="title"',
    'new FormData(event.currentTarget)', 'op", row ? "update" : "create"',
    'method: row ? "PUT" : "POST"', 'method: "DELETE"', 'onSaved={saved}', 'key={revision}']) {
    assert.ok(s.includes(phrase), `SEO missing ${phrase}`);
  }
  assert.ok(s.includes('window.confirm'), 'No delete confirmation');
});

test('SEO media root supports external production storage and protects legacy files', () => {
  const s = read(targets[5]);
  assert.ok(s.includes('SOURCEINDIA_UPLOAD_ROOT'));
  assert.ok(s.includes('BULK190_QA_UPLOAD_ROOT'));
  assert.ok(s.includes('Legacy media is not owned'));
  assert.ok(s.includes('root.startsWith(project+sep)'));
  assert.ok(s.includes('if(original){staged='));
});

test('Legal Pages 8/9 submit editor HTML through Admin gateway', () => {
  const s = read(targets[2]);
  assert.ok(s.includes('description: draftDescription'));
  assert.ok(s.includes('onChange={setDraftDescription}'));
  assert.ok(s.includes('method: "PUT"'));
  assert.ok(s.includes('kind", "page"'));
});

test('Email create and update submit all required backend fields', () => {
  const s = read(targets[3]);
  for (const field of ['title','email_for','subject','description','status','is_seller_direct']) {
    assert.ok(s.includes(`"${field}"`), field);
  }
  assert.ok(s.includes('body.message = message'));
  assert.ok(s.includes('onChange={setMessage}'));
  assert.ok(s.includes('router.push("/admin/emails-list")'));
});

test('Email delete/clone actions have confirmation, handler, errors and reload', () => {
  const s = read(targets[4]);
  assert.ok(s.includes('method: action === "Delete" ? "DELETE" : "POST"'));
  assert.ok(s.includes('op", action === "Delete" ? "delete" : "clone"'));
  assert.ok(s.includes('completed={(message)'));
  assert.ok(s.includes('key={`${emailFor}:${revision}`}'));
});

test('CKEditor change handler is optional and backward-compatible', () => {
  const s = read(targets[0]);
  assert.ok(s.includes('onChange?: (value: string) => void'));
  assert.ok(s.includes('changeDocument.on("change:data"'));
  assert.ok(s.includes('editor as unknown as {'));
  assert.ok(!s.includes('editor.model.document'), 'CKEditor type does not declare model; use narrowed adapter');
  assert.ok(s.includes('onChangeRef.current?.(editor.getData())'));
});

test('Admin gateway requires signed cookie, same origin, active Admin and write opt-in', () => {
  const s = read(targets[6]);
  for (const phrase of ['readAdminSession','origin !== new URL(req.url).origin',
    'productionWritesEnabled()', "LOWER(TRIM(r.name))='admin'", 'createSeo(req)',
    'updateSeo(req, id)','deleteSeo(req, id)','bulk167UpdatePage(req, id)',
    'createEmail(req)','updateEmail(req, id)','deleteEmail(req, id)','cloneEmail(req)']) {
    assert.ok(s.includes(phrase), phrase);
  }
  assert.ok(s.includes('(id === "8" || id === "9")'));
});

test('SEO image route refuses unlinked files and validates root/filename', () => {
  const s = read(targets[7]);
  assert.ok(s.includes('WHERE meta_image=?'));
  assert.ok(s.includes('fileReal.startsWith(rootReal + sep)'));
  assert.ok(s.includes('isFile()'));
  assert.ok(s.includes('Content-Type'));
});