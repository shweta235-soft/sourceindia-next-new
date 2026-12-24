import PublicShell from "@/components/layout/PublicShell";
import GetSupportPage from "@/components/public/GetSupportPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("get-support", "Get Support"); }

export default function Page() {
  return (
    <PublicShell>
      <GetSupportPage />
    </PublicShell>
  );
}
