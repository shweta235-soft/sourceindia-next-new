import { Suspense } from "react";
import PublicShell from "@/components/layout/PublicShell";
import ProductsListing from "@/components/products/ProductsListing";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("products", "Products"); }
export default function ProductsPage() {
 return <PublicShell><Suspense fallback={<div className="container-xxl py-5">Loading products...</div>}><ProductsListing /></Suspense></PublicShell>;
}
