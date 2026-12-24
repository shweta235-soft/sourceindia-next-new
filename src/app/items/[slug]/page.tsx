import PublicShell from "@/components/layout/PublicShell";
import ItemSubcategoryPage from "@/components/public/ItemSubcategoryPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return getPageSeoMetadata(slug, undefined, `/items/${encodeURIComponent(slug)}`);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PublicShell><ItemSubcategoryPage key={slug} slug={slug} level="items" /></PublicShell>;
}
