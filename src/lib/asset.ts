/** Match React frontend/src/config.js ROOT_URL: remove only the final /api. */
export function assetUrl(file?: string | null, fallback = "/default.png"): string {
  if (!file || file === "null" || file.endsWith("/null")) return fallback;
  if (/^(https?:)?\/\//i.test(file) || /^data:/i.test(file)) return file;
  if (file.startsWith("/default") || file.startsWith("/morecompany") || file.startsWith("/logo")) return file;
  // Images created by the native Next.js writers live on the local storage server,
  // not on the original external assets host. Preserve all legacy asset URLs.
  const path = file.replace(/^\/+/, "");
  if (/^upload\/products\/si189-[0-9a-f]{32}\.(?:jpg|jpeg|png|webp)$/i.test(path) ||
      /^upload\/users\/si183-[0-9a-f]{32}\.(?:jpg|jpeg|png|webp|pdf|ppt|pptx)$/i.test(path) ||
      /^upload\/category\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|jpeg|png|webp|gif)$/i.test(path)) return `/${path}`;
  const configured = process.env.NEXT_PUBLIC_ASSET_BASE_URL?.trim();
  const api = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const root = (configured || (api ? api.replace(/\/api\/?$/i, "") : "")).replace(/\/$/, "");
  return root ? `${root}/${file.replace(/^\/+/, "")}` : fallback;
}
