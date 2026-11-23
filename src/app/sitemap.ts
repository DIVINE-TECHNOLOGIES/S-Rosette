import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { getCollections, getPublishedProducts } from "@/services/catalog";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ["", "/shop", "/about", "/contact", "/faq", "/shipping-policy", "/returns-refunds", "/privacy-policy", "/terms"];
  let products: { slug: string; createdAt: string }[] = [];
  let collections: { slug: string }[] = [];
  try {
    [products, collections] = await Promise.all([getPublishedProducts(), getCollections()]);
  } catch {
    // Database unreachable at build time: emit the static pages only.
  }
  return [
    ...fixed.map((p) => ({ url: `${siteUrl}${p}` })),
    ...collections.map((c) => ({ url: `${siteUrl}/collections/${c.slug}` })),
    ...products.map((p) => ({ url: `${siteUrl}/products/${p.slug}`, lastModified: p.createdAt })),
  ];
}
