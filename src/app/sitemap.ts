import type { MetadataRoute } from "next";
import { connection } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { localAccountDatabase } from "@/lib/localAccountDatabase";

const PUBLIC_PATHS = [
  "/",
  "/enquiry",
  "/registration",
  "/login",
  "/products",
  "/plans",
  "/contact-us",
  "/knowledge-center",
  "/get-support",
  "/get-support/trackticket",
  "/get-support/createticket",
  "/privacy-policy",
  "/terms-conditions",
  "/trading-list",
  "/buyer-list",
  "/company-list",
  "/companies",
  "/categories",
  "/faq",
];

type SlugRow = RowDataPacket & { slug: string };
type CategoryPathRow = RowDataPacket & { category_slug: string; subcategory_slug?: string; item_slug?: string };

function publicSiteUrl(): URL | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try { return new URL(configured); } catch { return null; }
  }
  return process.env.NODE_ENV === "production" ? null : new URL("http://localhost:3000");
}

function routeUrl(base: URL, path: string): string {
  return new URL(path, base).toString();
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = publicSiteUrl();
  if (!base) return [];

  const entries: MetadataRoute.Sitemap = PUBLIC_PATHS.map((path) => ({
    url: routeUrl(base, path),
  }));
  const db = localAccountDatabase();
  if (!db) return entries;

  try {
    const [products] = await db.execute<SlugRow[]>(
      `SELECT DISTINCT p.slug
         FROM products p
         INNER JOIN company_info ci ON ci.company_id=p.company_id AND ci.is_delete=0
         INNER JOIN users u ON u.user_id=p.user_id AND u.status=1 AND u.is_delete=0 AND u.is_approve=1
        WHERE p.is_delete=0 AND p.status=1 AND p.is_approve=1
          AND p.slug IS NOT NULL AND p.slug<>''
        ORDER BY p.slug LIMIT 49950`,
    );
    const [companies] = await db.execute<SlugRow[]>(
      `SELECT DISTINCT ci.organization_slug AS slug
         FROM company_info ci
         INNER JOIN users u ON u.company_id=ci.company_id
          AND u.status=1 AND u.is_delete=0 AND u.is_approve=1
        WHERE ci.is_delete=0 AND ci.organization_slug IS NOT NULL AND ci.organization_slug<>''
        ORDER BY ci.organization_slug LIMIT 49950`,
    );
    const [categories] = await db.execute<SlugRow[]>(
      `SELECT slug FROM categories
        WHERE status=1 AND is_delete=0 AND slug IS NOT NULL AND slug<>''
        ORDER BY slug LIMIT 49950`,
    );
    const [subcategories] = await db.execute<CategoryPathRow[]>(
      `SELECT c.slug AS category_slug, s.slug AS subcategory_slug
         FROM sub_categories s INNER JOIN categories c ON c.category_id=s.category
        WHERE c.status=1 AND c.is_delete=0 AND s.status=1 AND s.is_delete=0
          AND c.slug IS NOT NULL AND c.slug<>'' AND s.slug IS NOT NULL AND s.slug<>''
        ORDER BY c.slug, s.slug LIMIT 49950`,
    );
    const [itemSubcategories] = await db.execute<CategoryPathRow[]>(
      `SELECT c.slug AS category_slug, s.slug AS subcategory_slug, i.slug AS item_slug
         FROM item_subcategory i
         INNER JOIN categories c ON c.category_id=i.category_id
         INNER JOIN sub_categories s ON s.sub_category_id=i.subcategory_id
        WHERE c.status=1 AND c.is_delete=0 AND s.status=1 AND s.is_delete=0
          AND i.status=1 AND i.is_delete=0
          AND c.slug IS NOT NULL AND c.slug<>'' AND s.slug IS NOT NULL AND s.slug<>''
          AND i.slug IS NOT NULL AND i.slug<>''
        ORDER BY c.slug, s.slug, i.slug LIMIT 49950`,
    );
    const [items] = await db.execute<SlugRow[]>(
      `SELECT DISTINCT i.slug FROM items i
        WHERE i.status=1 AND i.is_delete=0 AND i.slug IS NOT NULL AND i.slug<>''
        ORDER BY i.slug LIMIT 49950`,
    );
    const dynamic: MetadataRoute.Sitemap = [
      ...products.map(({ slug }) => ({ url: routeUrl(base, `/products/${encodeURIComponent(slug)}`) })),
      ...companies.map(({ slug }) => ({ url: routeUrl(base, `/companies/${encodeURIComponent(slug)}`) })),
      ...categories.map(({ slug }) => ({ url: routeUrl(base, `/categories/${encodeURIComponent(slug)}`) })),
      ...subcategories.map(({ category_slug, subcategory_slug }) => ({
        url: routeUrl(base, `/categories/${encodeURIComponent(category_slug)}/${encodeURIComponent(subcategory_slug ?? "")}`),
      })),
      ...itemSubcategories.map(({ category_slug, subcategory_slug, item_slug }) => ({
        url: routeUrl(base, `/categories/${encodeURIComponent(category_slug)}/${encodeURIComponent(subcategory_slug ?? "")}/${encodeURIComponent(item_slug ?? "")}`),
      })),
      ...items.map(({ slug }) => ({ url: routeUrl(base, `/items/${encodeURIComponent(slug)}`) })),
    ];
    return [...entries, ...dynamic].slice(0, 50_000);
  } catch {
    // Keep the public static sitemap available when the optional local DB is offline.
    return entries;
  }
}
