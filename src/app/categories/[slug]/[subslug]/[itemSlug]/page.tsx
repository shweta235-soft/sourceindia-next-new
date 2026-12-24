import PublicShell from "@/components/layout/PublicShell";
import ItemSubcategoryPage from "@/components/public/ItemSubcategoryPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export async function generateMetadata({ params }: { params: Promise<{ slug: string; subslug: string; itemSlug: string }> }) {
  const { slug, subslug, itemSlug } = await params;
  return getPageSeoMetadata(itemSlug, undefined, `/categories/${encodeURIComponent(slug)}/${encodeURIComponent(subslug)}/${encodeURIComponent(itemSlug)}`);
}

export default async function Page({ params }: { params: Promise<{ itemSlug: string }> }) {
  const { itemSlug } = await params;
  return <PublicShell><ItemSubcategoryPage key={itemSlug} slug={itemSlug} level="item-subcategories" /></PublicShell>;
}
