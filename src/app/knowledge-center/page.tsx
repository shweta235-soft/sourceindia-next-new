import PublicShell from "@/components/layout/PublicShell";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("knowledge-center", "Knowledge Center"); }
import KnowledgeCenterPage from "@/components/public/KnowledgeCenterPage";

export default function Page() {
  return <PublicShell><KnowledgeCenterPage /></PublicShell>;
}
