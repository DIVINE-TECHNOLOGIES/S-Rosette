import { z } from "zod";

const slug = z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

/** Rupees string → integer paise, rejecting NaN/negatives/over-precision. */
export const rupeesToPaise = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount like 499 or 499.50")
  .transform((v) => Math.round(Number(v) * 100));

const validCompare = (d: {price: number; compareAtPrice?: string}) => {
  if (!d.compareAtPrice) return true;
  const result = rupeesToPaise.safeParse(d.compareAtPrice);
  return result.success && result.data > d.price && result.data <= 100000000;
};
const compareMessage = "Enter an old price higher than the selling price, up to ₹10,00,000, or leave it blank.";

const productFields = z.object({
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

export const productSchema = productFields.refine(validCompare, compareMessage);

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

export const imagePath = z.string().regex(/^uploads\/[a-f0-9-]{36}\.(jpeg|png|webp|avif)$/);
export const videoPath = z.string().regex(/^uploads\/[a-f0-9-]{36}\.(mp4|webm|mov)$/);
const uniqueNames = (names: string[]) => new Set(names.map(n => n.toLowerCase())).size === names.length;

export const newProductSchema = productFields.pick({
  name: true, description: true, price: true, compareAtPrice: true, collectionId: true,
}).extend({
  publish: z.boolean(),
  stock: z.number().int().min(0).max(100000),
  models: z.array(variantSchema.shape.phoneModel).min(1, "Select at least one phone model.")
    .refine(uniqueNames, "A phone model is listed twice."),
  colours: z.array(z.object({
    name: z.string().trim().min(1, "Enter a name for each colour.").max(40),
    photoPath: imagePath.nullable(),
  })).max(30).refine(list => uniqueNames(list.map(c => c.name)), "A colour is listed twice."),
  photoPaths: z.array(imagePath).max(20),
  videoPath: videoPath.nullable(),
}).refine(validCompare, compareMessage).refine(d => d.photoPaths.length || d.colours.some(c => c.photoPath), "Add at least one photo.");
