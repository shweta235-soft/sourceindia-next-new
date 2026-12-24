import { Suspense } from "react";
import PublicShell from "@/components/layout/PublicShell";
import CompanyListingFilter from "@/components/public/CompanyListingFilter";
import { getPageSeoMetadata } from "@/lib/publicMetadata";
export function generateMetadata() { return getPageSeoMetadata("trading-list", "Trading List"); }
export default function Page() { return <PublicShell><Suspense fallback={<p className="container py-5">Loading...</p>}><CompanyListingFilter mode="trading" /></Suspense></PublicShell>; }
