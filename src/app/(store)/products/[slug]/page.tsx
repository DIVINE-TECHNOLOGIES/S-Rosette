import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/products/AddToCart";
import { Gallery } from "@/components/products/Gallery";
import { ProductCard } from "@/components/products/ProductCard";
import { primaryImage } from "@/lib/product-filters";
import { getProductBySlug, getPublishedProducts } from "@/services/catalog";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  try {
    const products = await getPublishedProducts();
    return products.map((p) => ({ slug: p.slug }));
  } catch {
    // Build without database access: pages render on first request instead.
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found" };
  return { title: p.name, description: p.shortDescription || undefined };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const all = await getPublishedProducts();
  const related = all
    .filter((p) => p.id !== product.id && p.collectionId === product.collectionId)
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10">
      <div className="grid gap-10 md:grid-cols-2">
        <Gallery videoUrl={product.videoUrl} images={product.images} name={product.name} />
        <div>
          <h1 className="text-4xl">{product.name}</h1>
          {product.shortDescription && <p className="mt-2">{product.shortDescription}</p>}
          <AddToCart product={product} imageUrl={primaryImage(product)?.url ?? null} />
          {product.description && (
            <div className="mt-8 border-t border-line pt-6 text-sm leading-relaxed">
              {product.description}
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="mb-6 text-3xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
