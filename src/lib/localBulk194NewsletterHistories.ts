import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { authorizedAdminFaq } from '@/lib/localAdminFaqAuth';
import { localAccountDatabase } from '@/lib/localAccountDatabase';

/** BULK194: original newsletterHistoriesController GET contracts.
 * The legacy endpoints lack admin middleware; native endpoints require an
 * admin session because responses disclose recipient identities.
 * Both operations are strictly read-only and never call a remote service.
 */
const reply = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store', 'Vary': 'Cookie', 'X-Content-Type-Options': 'nosniff' },
});
const authorized = (req: NextRequest): boolean => {
  if (authorizedAdminFaq(req)) return true;
  // The site's existing admin cookie has Path=/admin. For direct /v2/api/
  // calls, allow only an explicitly configured private server-to-server token.
  // Never expose this token to browser JS or query strings.
  const secret = process.env.SOURCEINDIA_NEWSLETTER_HISTORY_READ_TOKEN?.trim() ?? '';
  const header = req.headers.get('authorization') ?? '';
  const value = header.startsWith('Bearer ') ? header.slice(7) : '';
  const actual = Buffer.from(value);
  const expected = Buffer.from(secret);
  if (expected.length < 32 || actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
};
const unauthorized = () => reply({ message: 'Admin authorization required' }, 401);
const unavailable = () => reply({ message: 'Local database unavailable' }, 503);
const invalid = (message: string) => reply({ error: message }, 400);
const validId = (s: string | null) => Boolean(s && /^[1-9][0-9]{0,11}$/.test(s) && Number.isSafeInteger(Number(s)));
const num = (r: RowDataPacket | undefined, key: string): number => Number(r?.[key] ?? 0);

export async function newsletterHistoriesCount(req: NextRequest): Promise<Response> {
  if (!authorized(req)) return unauthorized();
  const p = new URL(req.url).searchParams;
  const raw = p.get('newsLatter_id');
  if (!raw) return invalid('newsLatter_id is required');
  if (p.getAll('newsLatter_id').length !== 1 || !validId(raw)) return invalid('Invalid newsLatter_id');
  const db = localAccountDatabase();
  if (!db) return unavailable();
  try {
    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN is_mail=1 THEN 1 ELSE 0 END),0) AS mailSent,
              COALESCE(SUM(CASE WHEN is_mail=0 THEN 1 ELSE 0 END),0) AS mailUnSent,
              COALESCE(SUM(CASE WHEN email_view_count=1 THEN 1 ELSE 0 END),0) AS mailOpen,
              COALESCE(SUM(CASE WHEN email_view_count=0 THEN 1 ELSE 0 END),0) AS mailNotOpen
         FROM news_latter_histories WHERE newsLatter_id=?`, [Number(raw)]);
    const r = rows[0];
    return reply({ all: num(r,'total'), mailSent: num(r,'mailSent'), mailUnSent: num(r,'mailUnSent'),
      mailOpen: num(r,'mailOpen'), mailNotOpen: num(r,'mailNotOpen') });
  } catch {
    return unavailable();
  }
}

const sortFields: Readonly<Record<string,string>> = {
  id: 'n.newsletter_history_id', is_mail: 'n.is_mail', created_at: 'n.created_at',
  updated_at: 'n.updated_at', code: 'n.code', email_view_count: 'n.email_view_count',
  user_name: "CONCAT(u.fname, ' ', u.lname)",
};
const pageParam = (value: string, maximum: number) => {
  if (!/^[1-9][0-9]*$/.test(value) || value.length > 7) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n <= maximum ? n : null;
};
export async function newsletterHistoriesServerSide(req: NextRequest): Promise<Response> {
  if (!authorized(req)) return unauthorized();
  const p = new URL(req.url).searchParams;
  for (const key of ['page','limit','search','sortBy','sort','newsLatter_id']) {
    if (p.getAll(key).length > 1) return invalid('Duplicate query parameter');
  }
  const page = pageParam(p.get('page') ?? '1', 100000);
  const limit = pageParam(p.get('limit') ?? '10', 100);
  if (page === null || limit === null) return invalid('Invalid pagination');
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) return invalid('Invalid pagination');
  const search = p.get('search') ?? '';
  if (search.length > 160 || /[\u0000-\u001f]/.test(search)) return invalid('Invalid search');
  const rawId = p.get('newsLatter_id');
  if (rawId !== null && !validId(rawId)) return invalid('Invalid newsLatter_id');
  const sortBy = p.get('sortBy') ?? 'id';
  const sortRequested = p.get('sort') ?? 'DESC';
  const direction = sortRequested === 'ASC' || sortRequested === 'DESC' ? sortRequested : 'ASC';
  // When sortBy is invalid, Express ignores requested sort and uses id DESC.
  const order = sortFields[sortBy] ? `${sortFields[sortBy]} ${direction}` : 'n.newsletter_history_id DESC';
  const predicates: string[] = [];
  const values: unknown[] = [];
  if (rawId !== null) { predicates.push('n.newsLatter_id=?'); values.push(Number(rawId)); }
  if (search) { predicates.push("CONCAT(u.fname, ' ', u.lname) LIKE ?"); values.push(`%${search}%`); }
  const from = 'FROM news_latter_histories n LEFT JOIN users u ON u.user_id=n.user_id';
  const where = predicates.length ? ' WHERE ' + predicates.join(' AND ') : '';
  const db = localAccountDatabase();
  if (!db) return unavailable();
  try {
    // Express applies baseWhere (including search) to totalRecords AND filteredRecords.
    const [counts] = await db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total ${from}${where}`, values);
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT n.newsletter_history_id AS id,n.user_id,
              CASE WHEN u.user_id IS NULL THEN NULL ELSE CONCAT(COALESCE(u.fname,'null'),' ',COALESCE(u.lname,'null')) END AS user_name,
              u.is_seller AS user_is_seller, n.is_mail,n.code,n.email_view_count,n.created_at,n.updated_at
         ${from}${where} ORDER BY ${order} LIMIT ? OFFSET ?`, [...values, limit, offset]);
    const total = num(counts[0], 'total');
    return reply({ data: rows.map(row => ({ id: row.id, user_id: row.user_id, user_name: row.user_name,
      user_is_seller: row.user_is_seller, is_mail: row.is_mail, code: row.code,
      email_view_count: row.email_view_count, created_at: row.created_at, updated_at: row.updated_at })),
      totalRecords: total, filteredRecords: total });
  } catch {
    return unavailable();
  }
}
