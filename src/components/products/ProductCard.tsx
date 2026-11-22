import Image from "next/image";
import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { isProductAvailable, primaryImage, priceRange } from "@/lib/product-filters";
import type { Product } from "@/types";

export function ProductCard({ product }: { product: Product }) {
  const img = primaryImage(product);
  const { min, max } = priceRange(product);
  const available = isProductAvailable(product);
  const onSale =
    product.compareAtPrice != null && product.compareAtPrice > product.price;

  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden border border-line bg-cream">
        {img && (
          <Image
            src={img.url}
            alt={img.altText || product.name}
            fill
            sizes="(min-width:1024px) 25vw, (min-width:768px) 33vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}
        {!available && (
          <span className="absolute left-2 top-2 bg-ivory px-2 py-1 text-xs text-cocoa">
            Sold out
          </span>
        )}
      </div>
      <h3 className="mt-3 font-serif text-xl leading-tight">{product.name}</h3>
      <p className="mt-1 text-sm">
        {min === max ? formatPaise(min) : `From ${formatPaise(min)}`}
        {onSale && (
          <span className="ml-2 text-ink/50 line-through">
            {formatPaise(product.compareAtPrice!)}
          </span>
        )}
      </p>
    </Link>
  );
}
