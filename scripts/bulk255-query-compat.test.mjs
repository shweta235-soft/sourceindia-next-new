import test from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const code = rel => readFileSync(resolve(root, rel), 'utf8');
const expectations = {
  'src/lib/localBulk116Products.ts': [
    'st.state_id=CAST(u.state AS UNSIGNED)',
    'country.country_id=CAST(u.country AS UNSIGNED)',
    'city.city_id=CAST(u.city AS UNSIGNED)',
  ],
  'src/lib/localBulk185Dashboard.ts': [
    'st.state_id=CAST(u.state AS UNSIGNED)',
    'ct.city_id=CAST(u.city AS UNSIGNED)',
  ],
  'src/lib/localBulk118PublicReads.ts': [
    'cl.color_id=CAST(ca.color AS UNSIGNED)',
  ],
  'src/lib/localBulk188Products.ts': [
    'co.core_activity_id=CAST(ci.core_activity AS UNSIGNED)',
    'ac.activity_id=CAST(ci.activity AS UNSIGNED)',
  ],
  'src/lib/localBulk181EnquiriesReads.ts': [
    'ca.core_activity_id=CAST(fc.core_activity AS UNSIGNED)',
    'a.activity_id=CAST(fc.activity AS UNSIGNED)',
  ],
  'src/lib/localBulk146NewsletterHistories.ts': [
    'u.user_id=CAST(h.user_id AS UNSIGNED)',
  ],
};
for (const [file, needles] of Object.entries(expectations)) {
  test('Explicit integer casts: ' + file, () => {
    const content = code(file);
    for (const text of needles) assert.ok(content.includes(text), `Missing ${text}`);
  });
}
test('Absent legacy company column source does not attempt destructive replacement', () => {
  const text = code('src/lib/localBulk184Users.ts');
  const guard = text.indexOf("const sourceColumns=await sqlRows(c,`SELECT COLUMN_NAME FROM information_schema.COLUMNS");
  const error = text.indexOf("LEGACY_COMPANY_CATEGORY_COLUMNS_ABSENT");
  const deleteSql = text.indexOf("'DELETE FROM seller_categories WHERE user_id=? AND seller_category_id=?'");
  assert.ok(guard >= 0 && error > guard && deleteSql > error);
  assert.match(text, /if\(!names\.has\('category_sell'\)\|\|!names\.has\('sub_category'\)\)/);
});
test('Read-only health script uses GET requests and skips dangerous routes', () => {
  const text = code('scripts/full-health-check.mjs');
  assert.match(text,/fetch\(url,\s*\{\s*method:\s*['"]GET['"]/);
  const plan=execFileSync(process.execPath,[resolve(root,'scripts/full-health-check.mjs'),'--plan=true'],{
    encoding:'utf8',windowsHide:true,env:{...process.env,SI_ADMIN_SESSION:'qa-plan',SI_USER_BEARER:'qa-plan'}
  });
  assert.match(plan,/^PLAN\s+\//m);
  assert.doesNotMatch(plan,/^PLAN\s+\/v2\/api\/(?:users|signup)\/insert-from-company\b/m);
  assert.ok(Number(plan.match(/skipped_unsafe=(\d+)/)?.[1])>=2);
  assert.ok(text.includes('SI_ADMIN_SESSION'));
});
