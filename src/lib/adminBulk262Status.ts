"use client";

import { lifecycleFetch } from "@/lib/lifecycleFetch";

/** All Admin browser mutations must target /admin so the HttpOnly Path=/admin session cookie is sent. */
export async function updateAdminStatus(resource: string, id: unknown, field: "status" | "is_approve" | "is_seller" | "top_category" | "is_home", value: 0 | 1 | 2 | 3): Promise<void> {
  const identifier = String(id ?? "");
  if (!/^[1-9]\d{0,14}$/.test(identifier)) throw new Error("Invalid row ID.");
  const response = await lifecycleFetch("/admin/status-write", {
    method: "PATCH", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resource, id: identifier, field, value }),
  });
  const data: unknown = await response.json().catch(() => null);
  const result = data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : null;
  if (!response.ok || result?.success === false || result?.status === false) {
    const message = result?.message ?? result?.error;
    throw new Error(typeof message === "string" && message ? message : `Status update rejected (HTTP ${response.status}).`);
  }
}
