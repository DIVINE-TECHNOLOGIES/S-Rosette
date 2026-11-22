"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { formatPaise } from "@/lib/money";

export default function CartPage() {
  const { items, ready, subtotal, setQuantity, remove } = useCart();

  if (!ready) {
    return <div className="mx-auto max-w-4xl px-4 py-16" aria-busy="true">Loading your cart…</div>;
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="text-4xl">Your cart is empty</h1>
        <Link href="/shop" className="btn mt-6">Continue shopping</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-4xl">Your cart</h1>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {items.map((i) => (
          <li key={i.variantId} className="flex gap-4 py-5">
            <div className="relative h-28 w-24 shrink-0 border border-line bg-cream">
              {i.imageUrl && (
                <Image src={i.imageUrl} alt="" fill sizes="96px" className="object-cover" />
              )}
            </div>
            <div className="flex-1">
              <Link href={`/products/${i.slug}`} className="font-serif text-xl text-cocoa">
                {i.name}
              </Link>
              <p className="text-sm">{i.phoneModel}</p>
              <p className="mt-1 text-sm">{formatPaise(i.unitPrice)}</p>
              <div className="mt-3 flex items-center gap-3 text-sm">
                <button
                  type="button"
                  className="btn btn-outline !px-3 !py-1"
                  aria-label={`Decrease quantity of ${i.name}`}
                  onClick={() => setQuantity(i.variantId, i.quantity - 1)}
                  disabled={i.quantity <= 1}
                >
                  −
                </button>
                <span aria-live="polite">{i.quantity}</span>
                <button
                  type="button"
                  className="btn btn-outline !px-3 !py-1"
                  aria-label={`Increase quantity of ${i.name}`}
                  onClick={() => setQuantity(i.variantId, i.quantity + 1)}
                  disabled={i.quantity >= i.maxQuantity}
                >
                  +
                </button>
                <button type="button" className="ml-3 underline" onClick={() => remove(i.variantId)}>
                  Remove
                </button>
              </div>
            </div>
            <p className="text-right">{formatPaise(i.unitPrice * i.quantity)}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 ml-auto max-w-xs space-y-2">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatPaise(subtotal)}</span>
        </div>
        <p className="text-sm">Shipping is calculated at checkout.</p>
        <Link href="/checkout" className="btn w-full">Checkout</Link>
        <Link href="/shop" className="btn btn-outline w-full">Continue shopping</Link>
      </div>
    </div>
  );
}
