import path from "node:path";

/**
 * Testimonial writes are enabled only when a dedicated isolated QA root is
 * configured. Reads use that same root during QA; production keeps the
 * established public upload/testimonials location.
 */
export function testimonialQaUploadRoot(): string | null {
  const raw = process.env.BULK177_QA_UPLOAD_ROOT?.trim();
  if (!raw || !path.isAbsolute(raw)) return null;

  const root = path.resolve(raw);
  const cwd = path.resolve(process.cwd());
  const segments = root.split(/[\\/]/).filter(Boolean);
  const containsQaSegment = segments.some((segment) => /^(qa|test|sandbox)(?:[-_].*)?$/i.test(segment));
  if (
    !containsQaSegment ||
    root === cwd ||
    root.startsWith(cwd + path.sep) ||
    root === path.resolve("/") ||
    root.length < 12
  ) return null;
  return root;
}

export function testimonialImageDirectory(): string | null {
  const configured = process.env.BULK177_QA_UPLOAD_ROOT?.trim();
  if (configured) {
    const root = testimonialQaUploadRoot();
    return root ? path.join(root, "testimonials") : null;
  }
  return path.join(process.cwd(), "upload", "testimonials");
}
