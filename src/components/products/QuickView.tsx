"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { colourHex, colourLabel } from "@/lib/colours";
import { formatPaise, unitPrice } from "@/lib/money";
import { coloursOf, imagesForColour } from "@/lib/product-colours";
import type { Product } from "@/types";

export function QuickView({
  product, initialColour, onClose, onColour,
}: {
  product: Product; initialColour: string | null; onClose: () => void; onColour: (c: string) => void;
}) {
  const { add } = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  const colours = coloursOf(product);
  const [colour, setColour] = useState<string | null>(initialColour);
  const [variantId, setVariantId] = useState("");
  const [shot, setShot] = useState(0);
  const [touched, setTouched] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const imgs = imagesForColour(product, colour);
  const current = imgs[Math.min(shot, imgs.length - 1)];
  const variants = product.variants.filter(
    (v) => v.isActive && (!colour || !v.colour || v.colour.toLowerCase() === colour.toLowerCase()),
  );
  const selected = variants.find((v) => v.id === variantId);
  const price = unitPrice(product.price, selected?.priceOverride);

  function pickColour(c: string) {
    setColour(c); onColour(c); setShot(0); setVariantId(""); setAdded(false);
  }

  function handleAdd() {
    setTouched(true);
    if (!selected || selected.stockQuantity <= 0) return;
    add({
      productId: product.id, variantId: selected.id, quantity: 1, name: product.name, slug: product.slug,
      imageUrl: current?.url ?? null, phoneModel: selected.colour ? `${selected.phoneModel} — ${selected.colour}` : selected.phoneModel,
      unitPrice: price, maxQuantity: selected.stockQuantity,
    });
    setAdded(true);
  }

  return (
    <dialog
      ref={ref} onClose={onClose} aria-label={`Quick view: ${product.name}`}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto w-[min(920px,94vw)] max-w-none rounded-none border-2 border-dashed border-line bg-ivory p-0 backdrop:bg-cocoa/50"
    >
      <div className="grid max-h-[90vh] overflow-y-auto md:grid-cols-2">
        <div>
          <div className="relative m-4 aspect-[4/5] bg-cream shadow">
            <span className="tape" aria-hidden="true" />
            {current && <Image src={current.url} alt={current.altText || product.name} fill sizes="460px" className="object-cover" />}
          </div>
          {imgs.length > 1 && (
            <ul className="flex gap-2 p-3">
              {imgs.map((i, k) => (
                <li key={i.id}>
                  <button type="button" onClick={() => setShot(k)} aria-label={`Photo ${k + 1}`}
                    className={`relative block h-14 w-12 overflow-hidden bg-cream ${k === shot ? "ring-2 ring-cocoa" : ""}`}>
                    <Image src={i.url} alt="" fill sizes="48px" className="object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-2xl normal-case">{product.name}</h2>
            <button type="button" onClick={onClose} aria-label="Close quick view" className="text-2xl leading-none">×</button>
          </div>
          <p className="text-xl font-bold">
            {formatPaise(price)}
            {product.compareAtPrice != null && product.compareAtPrice > product.price && !selected && (
              <span className="ml-2 text-base font-normal text-ink/45 line-through">{formatPaise(product.compareAtPrice)}</span>
            )}
          </p>
          {product.shortDescription && <p className="text-sm">{product.shortDescription}</p>}

          {colours.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold">Colour: <span className="font-normal">{colour ? colourLabel(colour) : ""}</span></p>
              <ul className="flex flex-wrap gap-2">
                {colours.map((c) => (
                  <li key={c.name}>
                    <button type="button" onClick={() => pickColour(c.name)} aria-pressed={colour?.toLowerCase() === c.name.toLowerCase()}
                      aria-label={`${colourLabel(c.name)}${c.inStock ? "" : " (sold out)"}`}
                      className={`h-8 w-8 rounded-full border border-black/10 ${colour?.toLowerCase() === c.name.toLowerCase() ? "ring-2 ring-cocoa ring-offset-2" : ""} ${c.inStock ? "" : "opacity-40"}`}
                      style={{ backgroundColor: colourHex(c.name) }} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Phone model</span>
            <select className="field" value={variantId} aria-invalid={touched && !selected}
              onChange={(e) => { setVariantId(e.target.value); setAdded(false); }}>
              <option value="">Select your phone model</option>
              {variants.map((v) => (
                <option key={v.id} value={v.id} disabled={v.stockQuantity <= 0}>
                  {v.phoneModel}{v.stockQuantity <= 0 ? " (sold out)" : ""}
                </option>
              ))}
            </select>
            {touched && !selected && <span role="alert" className="mt-1 block text-sm text-danger">Please choose a phone model.</span>}
          </label>

          <button type="button" className="btn w-full" onClick={handleAdd}>Add to cart</button>
          {added && (
            <p role="status" className="text-sm">Added to your cart. <Link href="/cart" className="underline">View cart</Link></p>
          )}
          <Link href={`/products/${product.slug}`} className="block text-center text-sm font-semibold underline underline-offset-4">
            View full details
          </Link>
        </div>
      </div>
    </dialog>
  );
}
