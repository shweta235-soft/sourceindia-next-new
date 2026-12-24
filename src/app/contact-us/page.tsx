import PublicShell from "@/components/layout/PublicShell";
import ContactUsPage from "@/components/public/ContactUsPage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("contact-us", "Contact Us"); }

export default function Page() {
  return (
    <PublicShell>
      <ContactUsPage />
    </PublicShell>
  );
}
