import { unstable_cache } from "next/cache";
import { demoCollections, demoProducts } from "@/lib/demo-data";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured, storagePublicUrl, storageVideoUrl } from "@/lib/supabase/config";
import type { Collection, Product } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */

function mapProduct(row: any): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.short_description ?? "",
    description: row.description ?? "",
    price: row.price,
    compareAtPrice: row.compare_at_price,
    collectionId: row.collection_id,
    tags: row.tags ?? [],
    isFeatured: row.is_featured,
    isPublished: row.is_published,
    createdAt: row.created_at,
    videoUrl: row.video_path ? storageVideoUrl(row.video_path) : null,
    images: (row.product_images ?? [])
      .map((i: any) => ({
        id: i.id,
        url: storagePublicUrl(i.storage_path),
        altText: i.alt_text ?? "",
        sortOrder: i.sort_order,
        isPrimary: i.is_primary,
        colour: i.colour ?? null,
      }))
      .sort((a: any, b: any) => a.sortOrder - b.sortOrder),
    variants: (row.product_variants ?? []).map((v: any) => ({
      id: v.id,
      productId: v.product_id,
      phoneModel: v.phone_model,
      colour: v.colour,
      sku: v.sku,
      stockQuantity: v.stock_quantity,
      isActive: v.is_active,
      priceOverride: v.price_override,
    })),
  };
}

function mapCollection(row: any): Collection {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    imageUrl: row.image_url,
    isActive: row.is_active,
    sortOrder: row.sort_order,
  };
}

const PRODUCT_SELECT = "*, product_images(*), product_variants(*)";

async function loadPublishedProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured()) return demoProducts.filter((p) => p.isPublished);
  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_published", true)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load products: ${error.message}`);
  return (data ?? []).map(mapProduct);
}

async function loadProductBySlug(slug: string): Promise<Product | null> {
  if (!isSupabaseConfigured()) {
    return demoProducts.find((p) => p.slug === slug && p.isPublished) ?? null;
  }
  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw new Error(`Failed to load product: ${error.message}`);
  return data ? mapProduct(data) : null;
}

async function loadCollections(): Promise<Collection[]> {
  if (!isSupabaseConfigured()) return demoCollections;
  const { data, error } = await createPublicClient()
    .from("collections")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(`Failed to load collections: ${error.message}`);
  return (data ?? []).map(mapCollection);
}

const CACHE = { tags: ["catalog"], revalidate: 60 };
/** Catalogue reads are cached for a minute (and cleared instantly on admin saves). */
export const getPublishedProducts = unstable_cache(loadPublishedProducts, ["products"], CACHE);
export const getProductBySlug = unstable_cache(loadProductBySlug, ["product-by-slug"], CACHE);
export const getCollections = unstable_cache(loadCollections, ["collections"], CACHE);

export async function getCollectionBySlug(
  slug: string,
): Promise<Collection | null> {
  const all = await getCollections();
  return all.find((c) => c.slug === slug) ?? null;
}