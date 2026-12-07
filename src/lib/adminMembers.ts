import { lifecycleFetch } from "@/lib/lifecycleFetch";
export type MemberKind = "buyers" | "sellers";
export type MemberVariant = "all" | "inactive" | "notApproved" | "notCompleted" | "deleted";
export type Member = Record<string, unknown>;
export type MemberList = { data: Member[]; totalRecords: number; filteredRecords: number };

export async function getAdminMemberData<T>(params: URLSearchParams, signal?: AbortSignal): Promise<T> {
  const response = await lifecycleFetch(`/admin/member-data?${params}`, { cache: "no-store", credentials: "same-origin", signal }) /* BULK234_MEMBER_COOKIE_SCOPE */;
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || "Members could not be loaded.");
  }
  return response.json() as Promise<T>;
}
