import PublicShell from "@/components/layout/PublicShell";
import CreateSupportTicket from "@/components/public/CreateSupportTicket";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("createticket", "Create Support Ticket"); }

export default function Page() {
  return <PublicShell><CreateSupportTicket /></PublicShell>;
}
