/** Central API adapter: replace the base URL in Phase 3, not individual pages. */
/* BULK210: browser fetches native same-origin APIs. Server retains configured origin
 * or legacy compatibility until server-only native origin is explicitly configured. */
const nativeApiPath = "/v2/api";
const serverOrigin = process.env.SOURCEINDIA_NEXT_ORIGIN?.replace(/\/+$/, "");
const legacyServerBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
const base = typeof window === "undefined"
  ? (serverOrigin ? `${serverOrigin}${nativeApiPath}` : legacyServerBase)
  : nativeApiPath;
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!base) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured");
  const url = `${base}/${path.replace(/^\//, "")}`;
  const response = await fetch(url, { ...init, cache: init.cache ?? "no-store" });
  if (!response.ok) throw new Error(`API ${response.status}: ${path}`);
  return response.json() as Promise<T>;
}
export function getApiBaseUrl(): string { return base ?? ""; }
