import PublicShell from "@/components/layout/PublicShell";
import CompaniesPage from "@/components/public/CompaniesPage";
import "@/legacy-assets/css/companies.css";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("companies", "Companies"); }

export default function Page() {
  return <PublicShell><CompaniesPage /></PublicShell>;
}
