import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {NextRequest} from 'next/server.js';

// Resolve the same aliases as Next when running this file directly with Node.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@/lib/adminSession') specifier = new URL('./adminSession.ts', import.meta.url).href;
    if (specifier === 'next/server') specifier = 'next/server.js';
    return next(specifier, context);
  },
});
const {proxy} = await import('../proxy.ts').finally(() => hooks.deregister());

for (const path of [
  '/admin/api', '/admin/api/local/faqs', '/admin/api/local/faqs/1',
  '/admin/api/local/testimonials', '/admin/api/local/testimonials/images/1',
  '/admin/product-companies', '/admin/product-company-options', '/admin/product-sellers',
  '/admin/product-write', '/admin/product-actions', '/admin/content-write', '/admin/native-write',
  '/admin/management-write', '/admin/buyer-write', '/admin/status-write',
]) {
  test('unsigned admin request gets private JSON 401 for '+path, async () => {
    const response = proxy(new NextRequest('http://localhost'+path));
    assert.equal(response.status,401);
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.equal(response.headers.get('location'),null);
    assert.match((await response.json()).message,/session/i);
  });
}

for (const path of ['/admin/faqs','/admin/api-other','/admin/product-write-other']) {
  test('anonymous page redirects to login with return path '+path, () => {
    const response = proxy(new NextRequest('http://localhost'+path));
    assert.equal(response.status,307);
    const target = new URL(response.headers.get('location'));
    assert.equal(target.pathname,'/admin/login');
    assert.equal(target.searchParams.get('returnTo'),path);
  });
}
