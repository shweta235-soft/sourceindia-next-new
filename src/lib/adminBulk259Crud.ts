"use client";

// BULK259: Explicit same-origin mutations. Server-side auth and QA/production gates remain authoritative.
import { lifecycleFetch } from "@/lib/lifecycleFetch";

export async function adminCrud(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", payload?: Record<string, unknown> | FormData): Promise<unknown> {
  const url = `/v2/api/${path.replace(/^\/+/, "")}`;
  const form = payload instanceof FormData;
  const response = await lifecycleFetch(url, {
    method, credentials: "same-origin", cache: "no-store",
    headers: form || payload === undefined ? undefined : { "Content-Type": "application/json" },
    body: payload === undefined ? undefined : form ? payload : JSON.stringify(payload),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data && typeof data === "object" && "message" in data && typeof data.message === "string"
      ? data.message : `Request failed (HTTP ${response.status})`;
    throw new Error(message);
  }
  return data;
}

export function idsForDelete(ids: (string | number)[]) {
  return ids.map(String).filter(id => /^[1-9]\d*$/.test(id));
}