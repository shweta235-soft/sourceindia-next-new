/** Pure Next.js App Router filesystem path -> browser URL conversion. */
import { relative, dirname, resolve } from 'node:path';
export function adminBrowserRoutePath(file, adminDir) {
  const relativePath = relative(resolve(adminDir), dirname(resolve(file))).replace(/\\/g, '/');
  if (relativePath.startsWith('../') || relativePath === '..') return null;
  const parts = relativePath.split('/').filter(p => p && p !== '.');
  // Dynamic values, parallel slots, and intercepting-route segments aren't safe to infer.
  if (parts.some(p => p.startsWith('[') || p.startsWith('@') || /^\(\.*\)/.test(p))) return null;
  const segments = parts.filter(p => !/^\([^/]*\)$/.test(p));
  return '/admin' + (segments.length ? '/' + segments.join('/') : '');
}