import PublicShell from "@/components/layout/PublicShell";
import Homepage from "@/components/home/Homepage";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("home", "Home"); }

// The public website owns "/". The Admin dashboard lives at "/admin".
export default function Home() {
  return (
    <PublicShell>
      <Homepage />
    </PublicShell>
  );
}
