import PublicShell from "@/components/layout/PublicShell";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("faq", "FAQ"); }
import FAQPage from "@/components/public/FAQPage";
export default function Page() { return <PublicShell><FAQPage /></PublicShell>; }
