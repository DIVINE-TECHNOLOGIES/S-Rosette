/**
 * SAMPLE DATA - development/preview only.
 *
 * These are illustrative sample products (placeholder artwork, invented prices
 * and phone models), NOT the real S.Rosette catalogue. Used automatically only
 * when Supabase is not configured. Real products are added in the admin panel.
 */
import type { Collection, Product } from "@/types";

export const demoCollections: Collection[] = [
  {
    "id": "c0000000-0000-4000-8000-000000000001",
    "name": "Pressed Florals",
    "slug": "pressed-florals",
    "description": "Layered botanical collage details.",
    "imageUrl": null,
    "isActive": true,
    "sortOrder": 1
  },
  {
    "id": "c0000000-0000-4000-8000-000000000002",
    "name": "Pearls & Charms",
    "slug": "pearls-and-charms",
    "description": "Pearl and antique-gold embellishment.",
    "imageUrl": null,
    "isActive": true,
    "sortOrder": 2
  },
  {
    "id": "c0000000-0000-4000-8000-000000000003",
    "name": "Paper & Ephemera",
    "slug": "paper-ephemera",
    "description": "Journal pages, tickets and keepsake scraps.",
    "imageUrl": null,
    "isActive": true,
    "sortOrder": 3
  }
];

const MODELS = ["iPhone 14", "iPhone 15", "Samsung S23", "Samsung S24"];
const DESC =
  "Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.";

type Seed = { n: number; name: string; slug: string; price: number; compare: number | null; col: string; img: string; tags: string[]; feat: boolean };
const SEEDS: Seed[] = [
  {
    "n": 1,
    "name": "Butter Meadow Case",
    "slug": "butter-meadow-case",
    "price": 89900,
    "compare": null,
    "col": "c0000000-0000-4000-8000-000000000001",
    "img": "/placeholders/sample-1.svg",
    "tags": [
      "sample",
      "floral"
    ],
    "feat": true
  },
  {
    "n": 2,
    "name": "Pearl Garden Case",
    "slug": "pearl-garden-case",
    "price": 99900,
    "compare": null,
    "col": "c0000000-0000-4000-8000-000000000002",
    "img": "/placeholders/sample-2.svg",
    "tags": [
      "sample",
      "pearl"
    ],
    "feat": true
  },
  {
    "n": 3,
    "name": "Antique Charm Case",
    "slug": "antique-charm-case",
    "price": 109900,
    "compare": 124900,
    "col": "c0000000-0000-4000-8000-000000000002",
    "img": "/placeholders/sample-3.svg",
    "tags": [
      "sample",
      "pearl"
    ],
    "feat": true
  },
  {
    "n": 4,
    "name": "Journal Page Case",
    "slug": "journal-page-case",
    "price": 84900,
    "compare": null,
    "col": "c0000000-0000-4000-8000-000000000003",
    "img": "/placeholders/sample-4.svg",
    "tags": [
      "sample",
      "paper"
    ],
    "feat": true
  },
  {
    "n": 5,
    "name": "Sage Blossom Case",
    "slug": "sage-blossom-case",
    "price": 94900,
    "compare": null,
    "col": "c0000000-0000-4000-8000-000000000001",
    "img": "/placeholders/sample-1.svg",
    "tags": [
      "sample",
      "floral"
    ],
    "feat": false
  },
  {
    "n": 6,
    "name": "Ticket Stub Case",
    "slug": "ticket-stub-case",
    "price": 89900,
    "compare": null,
    "col": "c0000000-0000-4000-8000-000000000003",
    "img": "/placeholders/sample-4.svg",
    "tags": [
      "sample",
      "paper"
    ],
    "feat": false
  },
  {
    "n": 7,
    "name": "Dried Bloom Case",
    "slug": "dried-bloom-case",
    "price": 104900,
    "compare": 119900,
    "col": "c0000000-0000-4000-8000-000000000001",
    "img": "/placeholders/sample-2.svg",
    "tags": [
      "sample",
      "floral"
    ],
    "feat": true
  },
  {
    "n": 8,
    "name": "Little Pearls Case",
    "slug": "little-pearls-case",
    "price": 79900,
    "compare": null,
    "col": "c0000000-0000-4000-8000-000000000002",
    "img": "/placeholders/sample-3.svg",
    "tags": [
      "sample",
      "pearl"
    ],
    "feat": false
  }
];

function makeProduct(s: Seed): Product {
  const id = `a0000000-0000-4000-8000-${String(s.n).padStart(12, "0")}`;
  return {
    id,
    name: s.name,
    slug: s.slug,
    shortDescription: "Sample product - replace with real details.",
    description: DESC,
    price: s.price,
    compareAtPrice: s.compare,
    collectionId: s.col,
    tags: s.tags,
    isFeatured: s.feat,
    isPublished: true,
    createdAt: new Date(2026, 0, s.n).toISOString(),
    images: [{ id: `i-${s.n}`, url: s.img, altText: `${s.name} (sample illustration)`, sortOrder: 0, isPrimary: true }],
    variants: MODELS.map((model, i) => ({
      id: `b0000000-0000-4000-8000-${String(s.n * 10 + i).padStart(12, "0")}`,
      productId: id,
      phoneModel: model,
      colour: null,
      sku: `SR-${String(s.n).padStart(2, "0")}-${model.replace(/\s+/g, "").toUpperCase()}`,
      stockQuantity: (s.n + i) % 7 === 0 ? 0 : 3 + ((s.n + i) % 4),
      isActive: true,
      priceOverride: null,
    })),
  };
}

export const demoProducts: Product[] = SEEDS.map(makeProduct);
