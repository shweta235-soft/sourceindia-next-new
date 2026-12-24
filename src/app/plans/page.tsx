import PublicShell from "@/components/layout/PublicShell";
import { getPageSeoMetadata } from "@/lib/publicMetadata";

export function generateMetadata() { return getPageSeoMetadata("plans", "Plans"); }
import SubscriptionPlans from "@/components/public/SubscriptionPlans";

function localQaMockCheckoutEnabled(){
 const host=(process.env.DB_HOST??"").trim().toLowerCase();
 const database=(process.env.DB_NAME??"").trim();
 const loopback=["localhost","127.0.0.1","::1"].includes(host);
 const qaDatabase=/(?:^|[_-])(?:qa|test|sandbox)(?:[_-]|$)/i.test(database);
 return process.env.NODE_ENV!=="production"&&loopback&&qaDatabase;
}

export default function Page(){return <PublicShell><SubscriptionPlans mockCheckoutEnabled={localQaMockCheckoutEnabled()}/></PublicShell>;}
