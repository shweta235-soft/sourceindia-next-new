import PublicShell from "@/components/layout/PublicShell";
import SubcategoriesPage from "@/components/public/SubcategoriesPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}) { const {slug}=await params; return getPageSeoMetadata(slug, undefined, `/categories/${encodeURIComponent(slug)}`); }
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 return <PublicShell><SubcategoriesPage slug={slug}/></PublicShell>;
}
