import Link from "next/link";
import { ProductCard } from "@/components/products/ProductCard";
import { siteConfig } from "@/lib/site";
import { getCollections, getPublishedProducts } from "@/services/catalog";

export const revalidate = 300;

export default async function HomePage() {
  const [products, collections] = await Promise.all([
    getPublishedProducts(),
    getCollections(),
  ]);
  const featured = products.filter((p) => p.isFeatured).slice(0, 4);

  return (
    <>
      <section className="bg-cream">
        <div className="mx-auto max-w-6xl px-4 py-20 text-center md:py-28">
          <h1 className="font-serif text-5xl leading-tight md:text-7xl">
            {siteConfig.hero.heading}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg">{siteConfig.hero.support}</p>
          <Link href="/shop" className="btn mt-8">
            {siteConfig.hero.cta}
          </Link>
        </div>
      </section>

      {collections.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl px-4">
          <h2 className="mb-6 text-3xl">Shop by collection</h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {collections.map((c) => (
              <Link
                key={c.id}
                href={`/collections/${c.slug}`}
                className="border border-line bg-cream p-6 transition-colors hover:border-gold"
              >
                <span className="font-serif text-2xl text-cocoa">{c.name}</span>
                {c.description && <p className="mt-1 text-sm">{c.description}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl px-4">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-3xl">Featured</h2>
            <Link href="/shop" className="text-sm underline">
              View all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto mt-20 max-w-3xl px-4 text-center">
        <h2 className="text-3xl">Made with care</h2>
        <p className="mt-4 text-lg">{siteConfig.brandStory}</p>
      </section>
    </>
  );
}
