import PublicShell from "@/components/layout/PublicShell";
import CompanyDetailPage from "@/components/public/CompanyDetailPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}) { const {slug}=await params; return getPageSeoMetadata(slug, undefined, `/companies/${encodeURIComponent(slug)}`); }
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 return <PublicShell><CompanyDetailPage slug={slug}/></PublicShell>;
}
