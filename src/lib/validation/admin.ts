import { z } from "zod";

const slug = z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

/** Rupees string → integer paise, rejecting NaN/negatives/over-precision. */
export const rupeesToPaise = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount like 499 or 499.50")
  .transform((v) => Math.round(Number(v) * 100));

export const productSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150),
  slug,
  shortDescription: z.string().trim().max(300).optional(),
  description: z.string().trim().max(5000).optional(),
  price: rupeesToPaise.refine((p) => p > 0 && p <= 100_000_000, "Price must be positive"),
  compareAtPrice: z.string().trim().optional().transform((v) => (v ? v : undefined)),
  collectionId: z.string().uuid().optional().or(z.literal("")),
  tags: z.string().trim().max(300).optional(),
  isFeatured: z.boolean(),
  isPublished: z.boolean(),
});

export const variantSchema = z.object({
  productId: z.string().uuid(),
  phoneModel: z.string().trim().min(1, "Phone model is required").max(80),
  colour: z.string().trim().max(60).optional(),
  sku: z.string().trim().max(60).optional(),
  stockQuantity: z.coerce.number().int().min(0, "Stock cannot be negative").max(100000),
  priceOverride: z.string().trim().optional(),
});

export const collectionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug,
  description: z.string().trim().max(500).optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000),
  isActive: z.boolean(),
});

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
