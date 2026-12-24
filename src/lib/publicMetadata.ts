import type { Metadata } from "next";
import { connection } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { localAccountDatabase } from "@/lib/localAccountDatabase";

type SeoRow = RowDataPacket & {
  title: string | null;
  meta_title: string | null;
  meta_keywords: string | null;
  meta_description: string | null;
  meta_image: string | null;
};

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function titleFromSlug(slug: string): string {
  return slug
    .replace(/-\d+$/, "")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const staticCanonicalPaths: Record<string, string> = {
  home: "/",
  privacy_policy: "/privacy-policy",
  terms_conditions: "/terms-conditions",
  trackticket: "/get-support/trackticket",
  createticket: "/get-support/createticket",
};

function publicSiteOrigin(): URL | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(new URL(configured).origin);
    } catch {
      return null;
    }
  }
  return process.env.NODE_ENV === "production" ? null : new URL("http://localhost:3000");
}

function canonicalFor(path: string | null): string | undefined {
  const origin = publicSiteOrigin();
  if (!origin || path === null) return undefined;
  return new URL(path.startsWith("/") ? path : `/${path}`, origin).toString();
}

async function readRows<T extends RowDataPacket>(sql: string, params: unknown[] = []): Promise<T[]> {
  const pool = localAccountDatabase();
  if (!pool) return [];
  const [rows] = await pool.execute<T[]>(sql, params);
  return rows;
}

/** Global Site Settings apply as metadata defaults to every public route. */
export async function getSiteMetadata(): Promise<Metadata> {
  await connection();
  const origin = publicSiteOrigin();
  try {
    const rows = await readRows<RowDataPacket & { meta_key: string; meta_value: string }>(
      "SELECT meta_key, meta_value FROM site_settings WHERE meta_key IN ('title','meta_keywords','meta_description')",
    );
    const values = Object.fromEntries(rows.map((row) => [row.meta_key, clean(row.meta_value)]));
    const title = values.title || "SourceIndia";
    const description = values.meta_description || "B2B electronics marketplace";
    return {
      ...(origin ? { metadataBase: origin } : {}),
      title: { default: title, template: `%s | ${title}` },
      description,
      ...(values.meta_keywords ? { keywords: values.meta_keywords.split(",").map((value: string) => value.trim()).filter(Boolean) } : {}),
      openGraph: { title, description, siteName: title, type: "website" },
      twitter: { card: "summary_large_image", title, description },
    };
  } catch {
    return {
      ...(origin ? { metadataBase: origin } : {}),
      title: "SourceIndia",
      description: "B2B electronics marketplace",
    };
  }
}

/** Per-route Seo Pages values override the global defaults when a matching slug exists. */
export async function getPageSeoMetadata(
  slug: string,
  fallbackTitle?: string,
  canonicalPath: string | null = staticCanonicalPaths[slug] ?? `/${slug}`,
): Promise<Metadata> {
  await connection();
  const defaults = await getSiteMetadata();
  const routeTitle = fallbackTitle || titleFromSlug(slug);
  const canonical = canonicalFor(canonicalPath);
  const routeMetadata = canonical ? { alternates: { canonical } } : {};
  try {
    const rows = await readRows<SeoRow>(
      "SELECT title, meta_title, meta_keywords, meta_description, meta_image FROM seo_pages WHERE slug=? LIMIT 1",
      [slug],
    );
    const row = rows[0];
    if (!row) return routeTitle ? {
      ...defaults,
      ...routeMetadata,
      title: routeTitle,
      openGraph: { ...(defaults.openGraph ?? {}), title: routeTitle },
      twitter: { ...(defaults.twitter ?? {}), title: routeTitle },
    } : defaults;
    const title = clean(row.meta_title) || clean(row.title) || routeTitle;
    const description = clean(row.meta_description) || (typeof defaults.description === "string" ? defaults.description : undefined);
    const keywords = clean(row.meta_keywords);
    const image = clean(row.meta_image);
    return {
      ...defaults,
      ...routeMetadata,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(keywords ? { keywords: keywords.split(",").map((value) => value.trim()).filter(Boolean) } : {}),
      openGraph: {
        ...(defaults.openGraph ?? {}),
        ...(title ? { title } : {}),
        ...(description ? { description } : {}),
        ...(image ? { images: [image.startsWith("/") ? image : `/${image}`] } : {}),
      },
      twitter: { ...(defaults.twitter ?? {}), ...(title ? { title } : {}), ...(description ? { description } : {}) },
    };
  } catch {
    return routeTitle ? {
      ...defaults,
      ...routeMetadata,
      title: routeTitle,
      openGraph: { ...(defaults.openGraph ?? {}), title: routeTitle },
      twitter: { ...(defaults.twitter ?? {}), title: routeTitle },
    } : defaults;
  }
}
