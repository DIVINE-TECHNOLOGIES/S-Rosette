import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopView, type ShopSearchParams } from "@/components/products/ShopView";
import {
  getCollectionBySlug,
  getCollections,
  getPublishedProducts,
} from "@/services/catalog";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<ShopSearchParams>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCollectionBySlug(slug);
  return { title: c?.name ?? "Collection" };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const [collection, collections, products, sp] = await Promise.all([
    getCollectionBySlug(slug),
    getCollections(),
    getPublishedProducts(),
    searchParams,
  ]);
  if (!collection) notFound();
  return (
    <ShopView
      title={collection.name}
      basePath={`/collections/${collection.slug}`}
      products={products}
      collections={collections}
      searchParams={sp}
      lockedCollection={collection}
    />
  );
}
