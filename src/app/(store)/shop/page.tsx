import type { Metadata } from "next";
import { ShopView, type ShopSearchParams } from "@/components/products/ShopView";
import { getCollections, getPublishedProducts } from "@/services/catalog";

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<ShopSearchParams>;
}) {
  const [products, collections, sp] = await Promise.all([
    getPublishedProducts(),
    getCollections(),
    searchParams,
  ]);
  return (
    <ShopView
      title="Shop"
      basePath="/shop"
      products={products}
      collections={collections}
      searchParams={sp}
    />
  );
}
