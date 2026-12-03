/* BULK224_NATIVE_ADMIN_NO_REMOTE: remote Express URL replaced by native registered GET; signed Admin guard preserved. */
import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';
import { NextRequest, NextResponse } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { leadText, type LeadRecord } from "@/lib/adminEnquiries";
import { siteSections } from "@/lib/adminSiteSettings";
import { getSite } from "@/lib/localBulk136Settings";

const fields = siteSections.flatMap(({ fields }) => fields.filter(([, , type]) => type !== "password").map(([name]) => name));

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: NextRequest) {
  if (!readAdminSession(request.cookies.get(adminSessionCookie)?.value)) {
    return json({ message: "Please sign in again to view site settings." }, 401);
  }
  const base = "/v2/api";
  // Native private settings require a server-only bearer. Never put it in a public env var.
  const privateToken = process.env.SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN ?? "";
  if (privateToken.length < 32 && !base) return json({ message: "The site settings API is not configured." }, 503);
  try {
    let response: Response;
    if (privateToken.length >= 32) {
      const nativeRequest = new NextRequest(new URL("/v2/api/settings/site", request.url), {
        headers: { authorization: `Bearer ${privateToken}` },
      });
      response = await getSite(nativeRequest);
    } else {
      // Compatibility only when the private native read token has not been provisioned.
      response = await nativeAdminGet(request, `settings/site`, {
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      });
    }
    if (!response.ok) throw new Error("Site settings request failed.");
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Unexpected site settings data.");

    const settings = data as LeadRecord;
    return json(Object.fromEntries(fields.map((name) => {
      const value = settings[name];
      if (name === "smtp_tls") {
        if (value === true || value === 1 || value === "1") return [name, "yes"];
        if (value === false || value === 0 || value === "0") return [name, "no"];
      }
      return [name, typeof value === "boolean" ? String(Number(value)) : leadText(value)];
    })));
  } catch {
    return json({ message: "Site settings could not be loaded." }, 502);
  }
}
