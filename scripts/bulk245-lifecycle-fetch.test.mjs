import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lifecycleFetch } from '../src/lib/lifecycleFetch.ts';

const targets = [
  'src/lib/api.ts',
  'src/lib/adminDashboardFetch.ts',
  'src/lib/adminEnquiries.ts',
  'src/lib/adminMembers.ts',
  'src/lib/adminMenuSettings.ts',
  'src/lib/adminManagement.ts',
  'src/lib/adminUserHistory.ts',
  'src/lib/adminCircular.ts',
  'src/lib/adminSupport.ts',
  'src/lib/adminSubmissions.ts',
  'src/lib/adminMailHistory.ts',
  'src/lib/adminUserActivity.ts',
  'src/lib/accountEnquiries.ts',
  'src/lib/accountLeadInbox.ts',
  'src/lib/sellerProducts.ts',
  'src/lib/accountEnquiryDirectory.ts',
  'src/lib/sourcingInterest.ts',
  'src/context/SiteSettingsContext.tsx',
  'src/components/layout/FrontHeader.tsx',
  'src/components/admin/AdminSettings.tsx',
  'src/components/admin/AdminReports.tsx',
];

test('BULK245: changed source routes initial abortable GETs through the shared client transport', () => {
  for (const target of targets) {
    const content = readFileSync(target, 'utf8');
    assert.match(content, /import\s*\{\s*lifecycleFetch\s*\}\s*from\s*['"]@\/lib\/lifecycleFetch['"]/,
      'Missing lifecycle import in '+target);
    assert.match(content, /lifecycleFetch\s*\(/, 'Missing call in '+target);
  }
});

test('BULK245: first Strict Mode effect canceled before dispatch never produces a request', async () => {
  const previousWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const calls = [];
  try {
    globalThis.window = {};
    globalThis.fetch = async (...args) => { calls.push(args); return new Response('{}', {status:200}); };
    const first = new AbortController();
    const discarded = lifecycleFetch('/api/site-settings', {cache:'no-store', signal:first.signal});
    first.abort();
    await assert.rejects(discarded, err => err?.name === 'AbortError');
    assert.equal(calls.length, 0);
    const live = new AbortController();
    const result = await lifecycleFetch('/api/site-settings', {cache:'no-store', signal:live.signal});
    assert.equal(result.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], '/api/site-settings');
    assert.equal(calls[0][1].cache, 'no-store');
  } finally {
    globalThis.fetch = originalFetch;
    if(previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('BULK245: POST and DELETE execute without microtask delay or body/credentials changes', async () => {
  const previousWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const calls = [];
  try {
    globalThis.window = {};
    globalThis.fetch = (input, init) => { calls.push({input, init}); return Promise.resolve(new Response(null,{status:204})); };
    const auth = new AbortController();
    const post = lifecycleFetch('/v2/api/signup/send-otp', {method:'POST',body:'test',credentials:'same-origin',signal:auth.signal});
    assert.equal(calls.length, 1, 'POST must dispatch synchronously');
    assert.equal(calls[0].init.body, 'test');
    assert.equal(calls[0].init.credentials, 'same-origin');
    await post;
    const del = lifecycleFetch('/admin/api/local/contacts/7',{method:'DELETE'});
    assert.equal(calls.length, 2);
    await del;
  } finally {
    globalThis.fetch = originalFetch;
    if(previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('BULK245: no cached or masked server errors, and server-side fetch remains immediate', async () => {
  const previousWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  let count = 0;
  try {
    globalThis.window = {};
    globalThis.fetch = () => {count++; return Promise.resolve(new Response('error',{status:503}));};
    const response = await lifecycleFetch('/api/site-settings',{signal:new AbortController().signal});
    assert.equal(response.status,503);
    assert.equal(count,1);
    delete globalThis.window;
    const pending = lifecycleFetch('/api/site-settings',{signal:new AbortController().signal});
    assert.equal(count,2, 'SSR fetch should dispatch immediately');
    await pending;
  } finally {
    globalThis.fetch = originalFetch;
    if(previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('BULK245: requests from different users are not coalesced or cached',async()=>{
  const previousWindow=globalThis.window;
  const originalFetch=globalThis.fetch;
  const seen=[];
  try {
    globalThis.window={};
    globalThis.fetch=async (_u,init)=>{seen.push(init.headers.Authorization);return new Response('{}',{status:200});};
    const signal=new AbortController().signal;
    await Promise.all([
      lifecycleFetch('/v2/api/signup/profile',{signal,headers:{Authorization:'Bearer userA'}}),
      lifecycleFetch('/v2/api/signup/profile',{signal,headers:{Authorization:'Bearer userB'}}),
    ]);
    assert.deepEqual(seen,['Bearer userA','Bearer userB']);
  } finally {
    globalThis.fetch=originalFetch;
    if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;
  }
});
