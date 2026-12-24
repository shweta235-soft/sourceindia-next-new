import PublicShell from "@/components/layout/PublicShell";
import "@/legacy-assets/css/product-detail.css";
import "@/legacy-assets/css/companydetails.css";
import ProductDetail from "@/components/products/ProductDetail";
import { getPageSeoMetadata } from "@/lib/publicMetadata";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}) { const {slug}=await params; return getPageSeoMetadata(slug, undefined, `/products/${encodeURIComponent(slug)}`); }
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 return <PublicShell><ProductDetail slug={slug}/></PublicShell>;
}
