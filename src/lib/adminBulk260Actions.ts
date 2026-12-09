"use client";
import { lifecycleFetch } from "@/lib/lifecycleFetch";

/** BULK263: all BULK260 Admin native mutations go through the cookie-scoped bridge. */
export async function adminBulk260Mutation(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", payload?: Record<string, unknown> | FormData): Promise<unknown> {
  const native = path.replace(/^\/?v2\/api\//, "").replace(/^\/+/, "");
  const options: RequestInit = { method, cache: "no-store", credentials: "same-origin" };
  if (payload instanceof FormData) options.body = payload;
  else if (payload !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(payload);
  }
  const response = await lifecycleFetch(`/admin/native-write?path=${encodeURIComponent(native)}`, options);
  const body: unknown = await response.json().catch(() => null);
  const result = body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : null;
  if (!response.ok || result?.success === false || result?.status === false) {
    const message = result?.message ?? result?.error;
    throw new Error(typeof message === "string" && message ? message : `Server rejected ${method} (${response.status}).`);
  }
  return body;
}
