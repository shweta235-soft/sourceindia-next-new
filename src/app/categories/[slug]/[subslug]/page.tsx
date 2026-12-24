import PublicShell from "@/components/layout/PublicShell";
import ItemSubcategoryPage from "@/components/public/ItemSubcategoryPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export async function generateMetadata({ params }: { params: Promise<{ slug: string; subslug: string }> }) {
  const { slug, subslug } = await params;
  return getPageSeoMetadata(subslug, undefined, `/categories/${encodeURIComponent(slug)}/${encodeURIComponent(subslug)}`);
}

export default async function Page({ params }: { params: Promise<{ subslug: string }> }) {
  const { subslug } = await params;
  return <PublicShell><ItemSubcategoryPage key={subslug} slug={subslug} level="item-categories" /></PublicShell>;
}
