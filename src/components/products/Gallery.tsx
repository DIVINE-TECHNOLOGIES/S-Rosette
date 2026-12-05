"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/types";

export function Gallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [active, setActive] = useState(0);
  if (images.length === 0) {
    return <div className="aspect-[4/5] bg-cream" />;
  }
  const current = images[active] ?? images[0];
  return (
    <div>
      <div className="polaroid !rotate-0 hover:!translate-y-0">
        <span className="tape" aria-hidden="true" />
      <div className="relative aspect-[4/5] overflow-hidden bg-cream">
        <Image
          src={current.url}
          alt={current.altText || name}
          fill
          priority
          sizes="(min-width:768px) 50vw, 100vw"
          className="object-contain"
        />
      </div>
      </div>
      {images.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2">
          {images.map((img, i) => (
            <li key={img.id}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show image ${i + 1} of ${images.length}`}
                aria-current={i === active}
                className={`relative block aspect-square w-full overflow-hidden border ${
                  i === active ? "border-cocoa" : "border-line"
                }`}
              >
                <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
