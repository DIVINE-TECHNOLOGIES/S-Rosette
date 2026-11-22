// Typed data models. All money is integer paise — never floating-point rupees.

export type Collection = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
};

export type ProductImage = {
  id: string;
  url: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
};

export type ProductVariant = {
  id: string;
  productId: string;
  phoneModel: string;
  colour: string | null;
  sku: string | null;
  stockQuantity: number;
  isActive: boolean;
  /** Paise. Null → inherit the product price. */
  priceOverride: number | null;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  /** Paise */
  price: number;
  /** Paise. Only shown when greater than price. */
  compareAtPrice: number | null;
  collectionId: string | null;
  tags: string[];
  isFeatured: boolean;
  isPublished: boolean;
  createdAt: string;
  images: ProductImage[];
  variants: ProductVariant[];
};

export type CartLine = {
  productId: string;
  variantId: string;
  quantity: number;
};

export type PaymentMethod = "razorpay" | "cod";
export type PaymentStatus =
  | "pending"
  | "authorized"
  | "captured"
  | "failed"
  | "refunded"
  | "not_applicable";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];
