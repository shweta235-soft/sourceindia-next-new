import { lifecycleFetch } from "@/lib/lifecycleFetch";
/* BULK223_NATIVE_API_ORIGIN: browser fixed same-origin, server explicit Next.js origin only. */
const nativeApiPath = "/v2/api";
function serverNativeApiBase(): string {
  const value = process.env.SOURCEINDIA_NEXT_ORIGIN?.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) return "";
    return url.origin + nativeApiPath;
  } catch { return ""; }
}
export function getApiBaseUrl(): string {
  return typeof window === "undefined" ? serverNativeApiBase() : nativeApiPath;
}
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) throw new Error('SOURCEINDIA_NEXT_ORIGIN must be set to the Next.js server origin for server-side API calls');
  const url = base + '/' + path.replace(/^\/+/, '');
  const response = await lifecycleFetch(url, { ...init, cache: init.cache ?? "no-store" });
  if (!response.ok) throw new Error(`API ${response.status}: ${path}`);
  return response.json() as Promise<T>;
}
