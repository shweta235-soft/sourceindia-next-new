import PublicShell from "@/components/layout/PublicShell";
import EnquiryPage from "@/components/public/EnquiryPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";
export function generateMetadata() { return getPageSeoMetadata("enquiry", "Open Enquiry"); }
export default function Page(){return <PublicShell><EnquiryPage/></PublicShell>}
