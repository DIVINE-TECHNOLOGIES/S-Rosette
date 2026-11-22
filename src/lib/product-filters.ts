import type { Product } from "@/types";

export type SortKey = "featured" | "newest" | "price-asc" | "price-desc";

export type ShopFilters = {
  q?: string;
  collectionId?: string;
  /** Paise */
  minPrice?: number;
  maxPrice?: number;
  phoneModel?: string;
  inStockOnly?: boolean;
  sort?: SortKey;
};

export function primaryImage(p: Product) {
  return p.images.find((i) => i.isPrimary) ?? p.images[0] ?? null;
}

export function isProductAvailable(p: Product): boolean {
  return p.variants.some((v) => v.isActive && v.stockQuantity > 0);
}

export function priceRange(p: Product): { min: number; max: number } {
  const prices = p.variants
    .filter((v) => v.isActive)
    .map((v) => v.priceOverride ?? p.price);
  if (prices.length === 0) return { min: p.price, max: p.price };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function filterProducts(
  products: Product[],
  f: ShopFilters,
): Product[] {
  const q = f.q?.trim().toLowerCase();
  const out = products.filter((p) => {
    if (q) {
      const hay = `${p.name} ${p.tags.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.collectionId && p.collectionId !== f.collectionId) return false;
    if (f.minPrice != null && p.price < f.minPrice) return false;
    if (f.maxPrice != null && p.price > f.maxPrice) return false;
    if (
      f.phoneModel &&
      !p.variants.some((v) => v.isActive && v.phoneModel === f.phoneModel)
    )
      return false;
    if (f.inStockOnly && !isProductAvailable(p)) return false;
    return true;
  });

  const sort = f.sort ?? "featured";
  return [...out].sort((a, b) => {
    switch (sort) {
      case "price-asc":
        return a.price - b.price;
      case "price-desc":
        return b.price - a.price;
      case "newest":
        return b.createdAt.localeCompare(a.createdAt);
      default:
        return Number(b.isFeatured) - Number(a.isFeatured) ||
          b.createdAt.localeCompare(a.createdAt);
    }
  });
}

export function allPhoneModels(products: Product[]): string[] {
  const set = new Set<string>();
  products.forEach((p) =>
    p.variants.forEach((v) => v.isActive && set.add(v.phoneModel)),
  );
  return [...set].sort();
}
