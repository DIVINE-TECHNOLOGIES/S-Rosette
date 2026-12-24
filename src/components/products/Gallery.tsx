"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/types";

/** Photos, plus an optional video shown as the last thumbnail. */
export function Gallery({ images, name, videoUrl = null }: { images: ProductImage[]; name: string; videoUrl?: string | null }) {
  // active === images.length means "show the video"
  const [active, setActive] = useState(0);
  if (images.length === 0 && !videoUrl) {
    return <div className="aspect-[4/5] bg-cream" />;
  }
  const showVideo = Boolean(videoUrl) && (active === images.length || images.length === 0);
  const current = images[active] ?? images[0];
  const thumbs = images.length + (videoUrl ? 1 : 0);
  return (
    <div>
      <div className="polaroid !rotate-0 hover:!translate-y-0">
        <span className="tape" aria-hidden="true" />
        <div className="relative aspect-[4/5] overflow-hidden bg-cream">
          {showVideo ? (
            <video
              src={videoUrl ?? undefined}
              poster={images[0]?.url}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full object-contain"
            />
          ) : (
            <Image
              src={current.url}
              alt={current.altText || name}
              fill
              priority
              sizes="(min-width:768px) 50vw, 100vw"
              className="object-contain"
            />
          )}
        </div>
      </div>
      {thumbs > 1 && (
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
          {videoUrl && (
            <li>
              <button
                type="button"
                onClick={() => setActive(images.length)}
                aria-label="Play product video"
                aria-current={showVideo}
                className={`relative flex aspect-square w-full items-center justify-center overflow-hidden border bg-cream ${
                  showVideo ? "border-cocoa" : "border-line"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z" /></svg>
                <span className="sr-only">Video</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}