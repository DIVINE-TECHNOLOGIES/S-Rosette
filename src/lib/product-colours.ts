import { colourHex } from "@/lib/colours";
import type { Product, ProductImage } from "@/types";

export type ColourOption = { name: string; hex: string; inStock: boolean };

/** Distinct colours across active variants, in the order they were added. */
export function coloursOf(p: Product): ColourOption[] {
  const map = new Map<string, ColourOption>();
  for (const v of p.variants) {
    if (!v.isActive || !v.colour) continue;
    const key = v.colour.trim().toLowerCase();
    const cur = map.get(key);
    const inStock = v.stockQuantity > 0;
    if (cur) cur.inStock ||= inStock;
    else map.set(key, { name: v.colour.trim(), hex: colourHex(v.colour), inStock });
  }
  return [...map.values()];
}

const same = (a: string | null, b: string | null) =>
  a != null && b != null && a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Photos to show for a colour: those tagged with it, else the general photos.
 * The first is the main image; the second (if any) is the hover image.
 */
export function imagesForColour(p: Product, colour: string | null): ProductImage[] {
  const tagged = colour ? p.images.filter((i) => same(i.colour, colour)) : [];
  if (tagged.length > 0) return tagged;
  const general = p.images.filter((i) => !i.colour);
  return general.length > 0 ? general : p.images;
}
