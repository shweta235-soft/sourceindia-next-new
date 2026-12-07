/**
 * BULK245 - Skip GET requests belonging to discarded React dev-effect setups.
 * Only browser GETs with an AbortSignal wait one microtask before starting I/O.
 * Real navigation/search aborts remain intact; all writes are forwarded unchanged.
 * This does NOT hide non-2xx HTTP responses or cache private data.
 */
export async function lifecycleFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  if (typeof window === 'undefined' || !init.signal ||
      (init.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase() !== 'GET') {
    return fetch(input, init);
  }
  await Promise.resolve();
  if (init.signal.aborted) {
    throw init.signal.reason ?? new DOMException('Request aborted before dispatch', 'AbortError');
  }
  return fetch(input, init);
}
