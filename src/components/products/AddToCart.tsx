"use client";

import Link from "next/link";
import { useState } from "react";
import { imagesForColour } from "@/lib/product-colours";
import { useCart } from "@/components/cart/CartProvider";
import { formatPaise, unitPrice } from "@/lib/money";
import type { Product } from "@/types";

export function AddToCart({
  product,
  imageUrl,
}: {
  product: Product;
  imageUrl: string | null;
}) {
  const { add } = useCart();
  const variants = product.variants.filter((v) => v.isActive);
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [touched, setTouched] = useState(false);

  const selected = variants.find((v) => v.id === variantId);
  const price = unitPrice(product.price, selected?.priceOverride);
  const inStock = selected ? selected.stockQuantity > 0 : false;

  function handleAdd() {
    setTouched(true);
    if (!selected || !inStock) return;
    add({
      productId: product.id,
      variantId: selected.id,
      quantity: qty,
      name: product.name,
      slug: product.slug,
      imageUrl: selected.colour ? imagesForColour(product, selected.colour)[0]?.url ?? imageUrl : imageUrl,
      phoneModel: selected.colour ? `${selected.phoneModel} — ${selected.colour}` : selected.phoneModel,
      unitPrice: price,
      maxQuantity: selected.stockQuantity,
    });
    setAdded(true);
  }

  if (variants.length === 0) {
    return <p className="mt-6 text-sm">Currently unavailable.</p>;
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-2xl">{formatPaise(price)}
        {product.compareAtPrice != null && product.compareAtPrice > price && (
          <del className="ml-2 text-base text-ink/60">{formatPaise(product.compareAtPrice)}</del>
        )}
      </p>

      <label className="block">
        <span className="mb-1 block text-sm">Phone model (required)</span>
        <select
          className="field"
          value={variantId}
          onChange={(e) => {
            setVariantId(e.target.value);
            setQty(1);
            setAdded(false);
          }}
          aria-invalid={touched && !selected}
        >
          <option value="">Select your phone model</option>
          {variants.map((v) => (
            <option key={v.id} value={v.id} disabled={v.stockQuantity <= 0}>
              {v.phoneModel}
              {v.colour ? ` — ${v.colour}` : ""}
              {v.stockQuantity <= 0 ? " (sold out)" : ""}
            </option>
          ))}
        </select>
        {touched && !selected && (
          <span role="alert" className="mt-1 block text-sm text-danger">
            Please choose a phone model.
          </span>
        )}
      </label>

      {selected && (
        <p className="text-sm" aria-live="polite">
          {selected.stockQuantity <= 0
            ? "Sold out"
            : selected.stockQuantity <= 3
              ? `Only ${selected.stockQuantity} left`
              : "In stock"}
        </p>
      )}

      <div className="flex items-center gap-3">
        <span className="text-sm">Quantity</span>
        <button
          type="button"
          className="btn btn-outline !px-3 !py-1"
          aria-label="Decrease quantity"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
        >
          −
        </button>
        <span className="w-6 text-center" aria-live="polite">{qty}</span>
        <button
          type="button"
          className="btn btn-outline !px-3 !py-1"
          aria-label="Increase quantity"
          disabled={!selected || qty >= (selected?.stockQuantity ?? 1)}
          onClick={() => setQty((q) => q + 1)}
        >
          +
        </button>
      </div>

      <button type="button" className="btn w-full" onClick={handleAdd}>
        Add to cart
      </button>

      {added && (
        <p role="status" className="text-sm">
          Added to your cart.{" "}
          <Link href="/cart" className="underline">View cart</Link>
        </p>
      )}

      <p className="text-sm">
        <Link href="/shipping-policy" className="underline">Shipping</Link>
        {" · "}
        <Link href="/returns-refunds" className="underline">Returns & refunds</Link>
      </p>
    </div>
  );
}
