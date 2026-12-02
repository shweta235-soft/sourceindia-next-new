/** BULK218 — read-only Admin exports from existing native services/schema.
 * No mutations, no legacy bridge, no logging of user records, no credential output.
 * These functions require a signed Admin cookie; callers must pass it explicitly.
 */
import 'server-only';
import type { NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { adminSessionCookie, readAdminSession } from '@/lib/adminSession';
import { localAccountDatabase } from '@/lib/localAccountDatabase';
import { listTickets } from '@/lib/localBulk120Tickets';
import { getCategories } from '@/lib/localBulk124TicketCategories';

const MAX_EXPORT_ROWS = 25000;
const reply = (data: unknown, status = 200): Response => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store', 'Vary': 'Cookie', 'X-Content-Type-Options': 'nosniff' },
});
const adminAllowed = (req: NextRequest) => Boolean(readAdminSession(req.cookies.get(adminSessionCookie)?.value));
const obj = (v:unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v:unknown) => typeof v === 'string' || typeof v === 'number' ? String(v) : '';

/** Registration export: include is_delete for accurate deleted/nondeleted selection. */
export async function bulk218RegistrationExport(req: NextRequest): Promise<Response> {
  if (!adminAllowed(req)) return reply({ message: 'Admin session required.' }, 401);
  if (req.nextUrl.searchParams.get('kind') !== 'registrations' || req.nextUrl.searchParams.get('action') !== 'export') {
    return reply({ message: 'Invalid export action.' }, 400);
  }
  const database = localAccountDatabase();
  if (!database) return reply({ message: 'Local database unavailable.' }, 503);
  const deleted = req.nextUrl.searchParams.get('deleted') === 'true' ? 1 : 0;
  try {
    // Same SELECT and LEFT JOIN conventions as localBulk147Registrations.ts; read only.
    const [rows] = await database.execute<RowDataPacket[]>(`SELECT r.registration_id AS id, r.category, r.name, r.email,
      r.mobile, s.name AS state_name, c.name AS city_name, r.designation, r.organization,
      r.created_at, r.updated_at, r.is_delete
      FROM registrations r
      LEFT JOIN states s ON s.state_id = r.state
      LEFT JOIN cities c ON c.city_id = r.city
      WHERE r.is_delete = ? ORDER BY r.registration_id ASC LIMIT 25001`, [deleted]);
    if (rows.length > MAX_EXPORT_ROWS) return reply({ message: 'Export too large; narrow the selection.' }, 413);
    return reply(rows.map(r => ({ id:r.id, category:r.category, name:r.name, email:r.email,
      mobile:r.mobile, state_name:r.state_name, city_name:r.city_name, designation:r.designation,
      organization:r.organization, created_at:r.created_at, updated_at:r.updated_at,
      is_delete:r.is_delete })));
  } catch {
    return reply({ message: 'Registration export unavailable.' }, 503);
  }
}

/** Tickets export: preserve admin category scope, status and category_name. */
export async function bulk218TicketExport(req: NextRequest): Promise<Response> {
  if (!adminAllowed(req)) return reply({ message: 'Admin session required.' }, 401);
  const ticketsResponse = await listTickets(req); // Enforces ticketAdminScope as well.
  if (!ticketsResponse.ok) return ticketsResponse;
  try {
    const rawTickets:unknown = await ticketsResponse.json();
    if (!Array.isArray(rawTickets)) return reply({ message: 'Invalid ticket export.' }, 502);
    if (rawTickets.length > MAX_EXPORT_ROWS) return reply({ message: 'Export too large.' }, 413);
    const categoriesResponse = await getCategories();
    if (!categoriesResponse.ok) return reply({ message: 'Ticket categories unavailable.' }, 503);
    const rawCategories:unknown = await categoriesResponse.json();
    if (!Array.isArray(rawCategories)) return reply({ message: 'Invalid categories.' }, 502);
    const names = new Map<string,string>(rawCategories.map((v:unknown) => {
      const row = obj(v); return [text(row.id), text(row.name)] as [string, string];
    }));
    return reply(rawTickets.map((v:unknown) => {
      const row = obj(v);
      return { ...row, full_name:[text(row.fname), text(row.lname)].filter(Boolean).join(' ').trim(),
        category_name: names.get(text(row.category)) ?? text(row.category_name) };
    }));
  } catch {
    return reply({ message: 'Ticket export unavailable.' }, 503);
  }
}
