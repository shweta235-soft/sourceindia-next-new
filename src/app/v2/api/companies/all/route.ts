import { localAccountDatabase } from '@/lib/localAccountDatabase';
import type { RowDataPacket } from 'mysql2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type CompanyRow = RowDataPacket & {
  id: number;
  organization_name: string | null;
  organization_slug: string | null;
};

/** Native parity for legacy/sourceindia-express/routes/companiesRoutes.js GET /all.
 * Original Sequelize model maps id to company_info.company_id.
 * No filtering, limit, sorting, mutations, or additional fields (matches Express).
 */
export async function GET() {
  const db = localAccountDatabase();
  if (!db) return Response.json({error:'Local database not configured.'}, {status:503});
  try {
    const [rows] = await db.execute<CompanyRow[]>(
      'SELECT company_id AS id, organization_name, organization_slug FROM company_info'
    );
    return Response.json(rows.map(row => ({
      id: row.id,
      organization_name: row.organization_name,
      organization_slug: row.organization_slug,
    })), {headers: {'Cache-Control':'no-store'}});
  } catch {
    return Response.json({error:'Unable to load companies.'}, {status:500});
  }
}
