import PublicShell from "@/components/layout/PublicShell";
import LegalContentPage from "@/components/public/LegalContentPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("privacy_policy", "Privacy Policy"); }
export default function Page() {return <PublicShell><LegalContentPage pageId={8} /></PublicShell>;}
