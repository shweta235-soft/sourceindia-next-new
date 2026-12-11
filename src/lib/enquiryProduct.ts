import 'server-only';
import type {PoolConnection, RowDataPacket} from 'mysql2/promise';

type EnquiryProduct = {
  user_id: number;
  company_id: number;
  title: string;
  category: string;
  sub_category: string;
  category_name: string;
  sub_category_name: string;
};
type Result = {product: EnquiryProduct} | {status: 404 | 422; message: string};

// Both enquiry forms select one product. Capture its catalogue labels together
// with the IDs. The seller's other categories and client-supplied labels do not
// establish which category this product belongs to.
export async function enquiryProduct(c: PoolConnection, productId: number, companyId: number): Promise<Result> {
  const [rows] = await c.execute<RowDataPacket[]>(`
    SELECT p.user_id, p.company_id, p.title, p.sub_category AS requested_sub,
           cat.category_id, cat.name AS category_name,
           sub.sub_category_id, sub.name AS sub_category_name, sub.category AS parent_id
      FROM products p
      LEFT JOIN sub_categories sub ON sub.sub_category_id = p.sub_category
        AND sub.status = 1 AND sub.is_delete = 0
      LEFT JOIN categories cat ON cat.category_id = COALESCE(NULLIF(p.category, 0), sub.category)
        AND cat.status = 1 AND cat.is_delete = 0
     WHERE p.product_id = ? AND p.is_delete = 0
     LIMIT 1`, [productId]);
  const row = rows[0];
  if (!row) return {status: 404, message: 'Product not found'};
  if (Number(row.company_id) !== companyId) {
    return {status: 422, message: 'Product does not belong to the selected company'};
  }
  const hasSub = row.requested_sub != null && Number(row.requested_sub) !== 0;
  const categoryName = String(row.category_name ?? '').trim();
  const subName = String(row.sub_category_name ?? '').trim();
  if (!row.category_id || !categoryName ||
      (hasSub && (!row.sub_category_id || !subName || Number(row.parent_id) !== Number(row.category_id)))) {
    return {status: 422, message: 'The selected product has an invalid or unavailable category. Please check its catalogue details.'};
  }
  return {product: {
    user_id: Number(row.user_id), company_id: companyId, title: String(row.title),
    category: String(row.category_id), category_name: categoryName,
    sub_category: hasSub ? String(row.sub_category_id) : '',
    sub_category_name: hasSub ? subName : '',
  }};
}
