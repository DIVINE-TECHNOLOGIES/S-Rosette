import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import Link from "next/link";
import { CollectionCircles } from "@/components/products/CollectionCircles";
import { Flower, Sprig, Squiggle } from "@/components/ui/Doodles";
import { ProductCard } from "@/components/products/ProductCard";
import { siteConfig } from "@/lib/site";
import { getSiteContent } from "@/services/site-content";
import { getCollections, getPublishedProducts } from "@/services/catalog";

export const revalidate = 300;

export default async function HomePage() {
  const [products, collections] = await Promise.all([
    getPublishedProducts(),
    getCollections(),
  ]);
  const content = await getSiteContent();
  const featured = products.filter((p) => p.isFeatured).slice(0, 4);

  // Banner chosen in Admin → Site content; otherwise the file in public/logo, if present.
  const fileBanner = existsSync(join(process.cwd(), "public/logo/s_rosette_website_banner.png"))
    ? "/logo/s_rosette_website_banner.png" : null;
  const banner = content.heroImageUrl ?? fileBanner;

  return (
    <>
      {/* Brand banner. Add the file at public/logo/s_rosette_website_banner.png */}
      {banner && (
        <Image src={banner} alt={siteConfig.name} width={1600} height={500} priority className="h-auto w-full" />
      )}

      <section className="mx-auto mt-6 max-w-[1400px] px-4">
        <div className="relative overflow-hidden bg-cream px-6 py-16 text-center md:py-24">
          <Flower className="absolute -left-6 top-6 h-24 w-24 rotate-[-12deg] opacity-90 md:left-10 md:h-32 md:w-32" />
          <Flower className="absolute -right-4 bottom-4 h-20 w-20 rotate-12 md:right-14 md:h-28 md:w-28" petal="#f2b8c2" centre="#b69a59" />
          <Sprig className="absolute bottom-0 left-4 hidden h-32 md:block" />
          <p className="hand text-3xl">handcrafted with love ✿</p>
          <h1 className="mx-auto mt-2 max-w-3xl text-5xl leading-none md:text-7xl">{content.heroHeading}</h1>
          <Squiggle className="mx-auto mt-3 h-3 w-48" />
          <p className="mx-auto mt-5 max-w-xl text-base md:text-lg">{content.heroSupport}</p>
          <Link href="/shop" className="btn mt-8">{content.heroCta}</Link>
        </div>
      </section>

      {collections.length > 0 && (
        <section className="mx-auto mt-10 max-w-[1400px] px-4 md:px-6" aria-label="Shop by collection">
          <p className="hand text-center text-2xl">find your favourite</p>
          <h2 className="mb-5 text-center text-3xl md:text-4xl">Shop by collection</h2>
          <CollectionCircles collections={collections} products={products} />
        </section>
      )}

      {featured.length > 0 && (
        <section className="mx-auto mt-12 max-w-[1400px] px-4">
          <div className="mb-5 flex items-end justify-between">
            <div><p className="hand text-2xl">loved by many</p><h2 className="text-3xl md:text-4xl">Bestsellers</h2></div>
            <Link href="/shop" className="text-sm font-semibold underline underline-offset-4">View all</Link>
          </div>
          <div className="scrap-grid mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      <section className="mx-auto mt-16 grid max-w-[1400px] gap-4 px-4 sm:grid-cols-3" aria-label="Why shop with us">
        {[
          ["Handcrafted", "Made in small batches, with the little details done by hand."],
          ["UPI or Cash on Delivery", "Pay the way you prefer. We confirm UPI payments personally."],
          ["Here to help", "Questions about your order? Reach out and we'll sort it."],
        ].map(([t, d]) => (
          <div key={t} className="polaroid !p-6">
            <span className="tape" aria-hidden="true" /><h3 className="text-lg">{t}</h3><p className="mt-1 text-sm">{d}</p></div>
        ))}
      </section>

      <section className="mx-auto mt-16 max-w-3xl px-4 text-center">
        <p className="hand text-2xl">our little story</p>
        <h2 className="text-3xl md:text-4xl">Made with care</h2>
        <p className="mt-3 text-base md:text-lg">{content.brandStory}</p>
      </section>
    </>
  );
}
