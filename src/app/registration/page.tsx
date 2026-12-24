import PublicShell from "@/components/layout/PublicShell";
import RegistrationPage from "@/components/public/RegistrationPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";
export function generateMetadata() { return getPageSeoMetadata("registration", "Registration"); }
export default function Page(){return <PublicShell><RegistrationPage/></PublicShell>}
