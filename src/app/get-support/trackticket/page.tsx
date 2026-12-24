import PublicShell from "@/components/layout/PublicShell";
import SupportPortal from "@/components/public/SupportPortal";
import TrackSupportTicket from "@/components/public/TrackSupportTicket";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("trackticket", "Track Support Ticket"); }

export default function Page() {
  return <PublicShell><SupportPortal><TrackSupportTicket /></SupportPortal></PublicShell>;
}
