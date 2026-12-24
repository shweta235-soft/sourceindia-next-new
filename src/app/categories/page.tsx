import PublicShell from "@/components/layout/PublicShell";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("categories", "Categories"); }
import CategoriesPage from "@/components/public/CategoriesPage";
export default function Page(){return <PublicShell><CategoriesPage/></PublicShell>}
