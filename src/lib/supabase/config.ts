export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export const PRODUCT_IMAGE_BUCKET = "product-images";

export function storagePublicUrl(path: string): string {
  // Site-relative (demo placeholder) or absolute paths are used as-is.
  if (path.startsWith("/") || /^https?:\/\//.test(path)) return path;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/${path}`;
}

export const PRODUCT_VIDEO_BUCKET = "product-videos";
export function storageVideoUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${PRODUCT_VIDEO_BUCKET}/${path}`;
}