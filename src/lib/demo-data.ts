/**
 * DEMO SEED DATA — development only.
 *
 * Nothing here is the client's real catalogue. Names, prices, phone models and
 * stock are placeholders so the UI can be exercised before real data exists.
 * Used automatically only when Supabase is not configured. Replace by loading
 * real products through the admin dashboard (or supabase/seed.sql).
 */
import type { Collection, Product } from "@/types";

const PLACEHOLDER = "/placeholders/case.svg";
const MODELS = ["iPhone 14", "iPhone 15", "Samsung S23", "Samsung S24"];

export const demoCollections: Collection[] = [
  {
    id: "c0000000-0000-4000-8000-000000000001",
    name: "Demo Collection One",
    slug: "demo-collection-one",
    description: "Placeholder collection for development.",
    imageUrl: null,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "c0000000-0000-4000-8000-000000000002",
    name: "Demo Collection Two",
    slug: "demo-collection-two",
    description: "Placeholder collection for development.",
    imageUrl: null,
    isActive: true,
    sortOrder: 2,
  },
];

function makeProduct(n: number): Product {
  const id = `a0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const pad = String(n).padStart(2, "0");
  const price = (399 + (n % 5) * 100) * 100; // paise
  return {
    id,
    name: `Demo Case ${pad}`,
    slug: `demo-case-${pad}`,
    shortDescription: "Demo product — replace with real catalogue data.",
    description:
      "This is placeholder demo content used during development. Real product names, descriptions, materials and care details must be supplied by the client.",
    price,
    compareAtPrice: n % 4 === 0 ? price + 10000 : null,
    collectionId: demoCollections[n % 2].id,
    tags: ["demo", n % 2 ? "floral" : "pearl"],
    isFeatured: n <= 4,
    isPublished: true,
    createdAt: new Date(2026, 0, n).toISOString(),
    images: [
      {
        id: `i-${n}-1`,
        url: PLACEHOLDER,
        altText: `Placeholder image for Demo Case ${pad}`,
        sortOrder: 0,
        isPrimary: true,
      },
    ],
    variants: MODELS.map((model, i) => ({
      id: `b0000000-0000-4000-8000-${String(n * 10 + i).padStart(12, "0")}`,
      productId: id,
      phoneModel: model,
      colour: null,
      sku: `DEMO-${pad}-${model.replace(/\s+/g, "").toUpperCase()}`,
      // A couple of variants out of stock so availability states are testable.
      stockQuantity: (n + i) % 5 === 0 ? 0 : 3 + ((n + i) % 4),
      isActive: true,
      priceOverride: null,
    })),
  };
}

export const demoProducts: Product[] = Array.from({ length: 12 }, (_, i) =>
  makeProduct(i + 1),
);
