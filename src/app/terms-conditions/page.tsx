import PublicShell from "@/components/layout/PublicShell";
import LegalContentPage from "@/components/public/LegalContentPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("terms_conditions", "Terms and Conditions"); }
export default function Page() {return <PublicShell><LegalContentPage pageId={9} /></PublicShell>;}
