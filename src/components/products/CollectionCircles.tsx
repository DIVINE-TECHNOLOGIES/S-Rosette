import Image from "next/image";
import Link from "next/link";
import { primaryImage } from "@/lib/product-filters";
import type { Collection, Product } from "@/types";

/** Round collection shortcuts, like a category row. "All" is filled when nothing is selected. */
export function CollectionCircles({
  collections, products, activeSlug,
}: { collections: Collection[]; products: Product[]; activeSlug?: string | null }) {
  const items = collections.map((c) => {
    const first = products.find((p) => p.collectionId === c.id);
    return { c, src: c.imageUrl ?? (first ? primaryImage(first)?.url ?? null : null) };
  });
  const circle = "relative flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full bg-cream md:h-[110px] md:w-[110px]";
  const ring = "inline-block rounded-full border-2 border-dashed border-cocoa/35 p-1 transition-transform hover:rotate-6";
  return (
    <ul className="flex justify-start gap-6 overflow-x-auto px-1 py-2 md:justify-center md:gap-9" aria-label="Collections">
      <li className="shrink-0 text-center">
        <Link href="/shop" aria-current={!activeSlug ? "page" : undefined}>
          <span className={`${ring} ${!activeSlug ? "!border-accent" : ""}`}><span className={`${circle} ${!activeSlug ? "!bg-butter" : ""}`}>
            <span className="hand !text-cocoa text-4xl">all</span>
          </span></span>
          <span className={`mt-2 block text-sm ${!activeSlug ? "font-semibold text-accent" : "text-ink/60"}`}>All</span>
        </Link>
      </li>
      {items.map(({ c, src }) => {
        const active = activeSlug === c.slug;
        return (
          <li key={c.id} className="w-[84px] shrink-0 text-center md:w-[110px]">
            <Link href={`/collections/${c.slug}`} aria-current={active ? "page" : undefined}>
              <span className={`${ring} ${active ? "!border-accent !border-solid" : ""}`}><span className={circle}>
                {src && <Image src={src} alt="" fill sizes="110px" className="object-cover" />}
              </span></span>
              <span className={`mt-2 block text-sm leading-tight ${active ? "font-semibold text-accent" : "text-ink/60"}`}>{c.name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
