import PublicShell from "@/components/layout/PublicShell";
import LoginPage from "@/components/public/LoginPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";
export function generateMetadata() { return getPageSeoMetadata("login", "Login"); }
export default function Page(){return <PublicShell><LoginPage/></PublicShell>}
