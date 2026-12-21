"use client";
/** BULK263: authenticated /admin write route; native handlers retain all existing gates. */
import { lifecycleFetch } from "@/lib/lifecycleFetch";

export async function adminCrud(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", payload?: Record<string, unknown> | FormData): Promise<unknown> {
  const native = path.replace(/^\/?v2\/api\//, "").replace(/^\/+/, "");
  const url = `/admin/native-write?path=${encodeURIComponent(native)}`;
  const form = payload instanceof FormData;
  const response = await lifecycleFetch(url, {
    method, credentials: "same-origin", cache: "no-store",
    headers: form || payload === undefined ? undefined : { "Content-Type": "application/json" },
    body: payload === undefined ? undefined : form ? payload : JSON.stringify(payload),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || (data && typeof data === "object" && !Array.isArray(data) &&
      ((data as {success?: unknown}).success === false || (data as {status?: unknown}).status === false))) {
    const result = data && typeof data === "object" && !Array.isArray(data) ? data as { message?: unknown; error?: unknown } : null;
    const message = typeof result?.message === "string" ? result.message
      : typeof result?.error === "string" ? result.error
      : `Request failed (HTTP ${response.status})`;
    throw new Error(message);
  }
  return data;
}

export function idsForDelete(ids: (string | number)[]) {
  return ids.map(String).filter(id => /^[1-9]\d*$/.test(id));
}
