"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { QuickView } from "@/components/products/QuickView";
import { colourLabel } from "@/lib/colours";
import { formatPaise } from "@/lib/money";
import { coloursOf, imagesForColour } from "@/lib/product-colours";
import { isProductAvailable, priceRange } from "@/lib/product-filters";
import type { Product } from "@/types";

/**
 * Product tile: colour swatches switch the photo in place, hovering swaps to a second
 * photo, and "Quick view" opens a popup so shoppers can buy without leaving the grid.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const colours = coloursOf(product);
  const firstInStock = colours.find((c) => c.inStock) ?? colours[0];
  const [colour, setColour] = useState<string | null>(firstInStock?.name ?? null);
  const [quick, setQuick] = useState(false);

  const imgs = imagesForColour(product, colour);
  const main = imgs[0];
  const hover = imgs[1];
  const { min, max } = priceRange(product);
  const available = isProductAvailable(product);
  const onSale = product.compareAtPrice != null && product.compareAtPrice > product.price;
  const href = `/products/${product.slug}`;

  return (
    <article className="group polaroid">
      <span className="tape" aria-hidden="true" />
      <div className="relative aspect-[4/5] overflow-hidden bg-cream">
        <Link href={href} aria-label={product.name} className="absolute inset-0">
          {main && (
            <Image
              key={main.id} src={main.url} alt={main.altText || product.name} fill priority={priority}
              sizes="(min-width:1024px) 25vw, (min-width:768px) 33vw, 50vw"
              className={`object-cover transition-opacity duration-300 ${hover ? "group-hover:opacity-0" : ""}`}
            />
          )}
          {hover && (
            <Image
              key={hover.id} src={hover.url} alt="" fill aria-hidden="true"
              sizes="(min-width:1024px) 25vw, (min-width:768px) 33vw, 50vw"
              className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
          )}
        </Link>
        {!available && (
          <span className="stamp absolute left-3 top-3">sold out</span>
        )}
        {available && (
          <button
            type="button" onClick={() => setQuick(true)}
            className="absolute inset-x-3 bottom-3 border border-dashed border-cocoa/50 bg-white/95 py-2.5 text-xs font-semibold uppercase tracking-wider opacity-100 shadow transition-opacity hover:bg-white md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          >
            Quick view
          </button>
        )}
      </div>

      {colours.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 px-1" aria-label="Colours">
          {colours.map((c) => {
            const active = colour?.toLowerCase() === c.name.toLowerCase();
            return (
              <li key={c.name}>
                <button
                  type="button" onClick={() => setColour(c.name)}
                  aria-label={`${colourLabel(c.name)}${c.inStock ? "" : " (sold out)"}`} aria-pressed={active}
                  title={colourLabel(c.name)}
                  className={`relative block h-6 w-6 rounded-full border border-black/10 ${active ? "ring-2 ring-cocoa ring-offset-2" : ""}`}
                  style={{ backgroundColor: c.hex }}
                >
                  {!c.inStock && <span aria-hidden="true" className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 rotate-45 bg-black/50" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <h3 className="mt-3 px-1 text-[15px] font-normal leading-snug">
        <Link href={href} className="hover:underline">{product.name}</Link>
      </h3>
      <p className="mt-1 px-1 text-[15px]">
        <span className="font-bold">{min === max ? formatPaise(min) : `From ${formatPaise(min)}`}</span>
        {onSale && <span className="ml-2 text-ink/45 line-through">{formatPaise(product.compareAtPrice!)}</span>}
      </p>

      {quick && <QuickView product={product} initialColour={colour} onClose={() => setQuick(false)} onColour={setColour} />}
    </article>
  );
}
