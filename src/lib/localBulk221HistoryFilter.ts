/** BULK221: User History filter buckets.
 * Bucket values come from adminUserHistory.ts. Conditions follow existing
 * native Seller/Buyer server-side grids and count contracts, not guessed from labels.
 * The historic Express signup/server-side ignores mail_type, so this is a functional
 * extension, NOT an assertion of Express parity.
 * No queries/writes are performed by this module.
 */
export const BULK221_HISTORY_BUCKETS: Record<string, [string, number][]> = {
  "active_seller": [["is_seller",1],["is_delete",0],["status",1],["member_role",1],["is_complete",1],["is_approve",1]],
  "inactive_seller": [["is_seller",1],["is_delete",0],["status",0],["member_role",1],["is_complete",1],["is_approve",1]],
  "not_completed_seller": [["is_seller",1],["is_delete",0],["status",1],["member_role",1],["is_complete",0],["is_approve",0]],
  "not_approve_seller": [["is_seller",1],["is_delete",0],["status",1],["member_role",1],["is_complete",1],["is_approve",0]],
  "delete_seller": [["is_seller",1],["is_delete",1]],
  "active_buyer": [["is_seller",0],["is_delete",0],["status",1],["is_approve",1],["member_role",1],["is_complete",1]],
  "inactive_buyer": [["is_seller",0],["is_delete",0],["status",0]],
  "not_approve_buyer": [["is_seller",0],["is_delete",0],["status",1],["is_complete",1],["is_approve",0]],
  "delete_buyer": [["is_seller",0],["is_delete",1]]
};
const allow = new Set(['is_seller','is_delete','status','member_role','is_complete','is_approve']);
export function bulk221HistoryPredicate(key: string | null): {sql: string, params: number[]} | false | null {
  if(key===null || key==='') return null;
  const group = BULK221_HISTORY_BUCKETS[key];
  if(!group) return false;
  if(!group.every(([column,value])=>allow.has(column) && (value===0 || value===1)))return false;
  return {sql: group.map(([column])=>`u.${column}=?`).join(' AND '),params:group.map(([,value])=>value)};
}
