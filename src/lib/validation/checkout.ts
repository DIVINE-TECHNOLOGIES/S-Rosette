import { z } from "zod";

/** Indian mobile: optional +91/91/0 prefix, then 10 digits starting 6–9. */
const MOBILE = /^(?:\+?91[\s-]?|0)?([6-9]\d{9})$/;
/** Indian PIN: 6 digits, first digit non-zero. */
const PIN = /^[1-9]\d{5}$/;

export const MAX_LINE_QUANTITY = 10;
export const MAX_CART_LINES = 20;

export const cartLineSchema = z.object({
  variantId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY),
});

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[()]/g, ""))
    .refine((v) => MOBILE.test(v), "Enter a valid 10-digit mobile number")
    .transform((v) => v.match(MOBILE)![1]),
  email: z
    .string()
    .trim()
    .max(254)
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine(
      (v) => v === undefined || z.email().safeParse(v).success,
      "Enter a valid email address",
    ),
  addressLine1: z.string().trim().min(3, "Enter your address").max(200),
  addressLine2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2, "Enter your city").max(80),
  state: z.string().trim().min(2, "Enter your state").max(80),
  pinCode: z.string().trim().regex(PIN, "Enter a valid 6-digit PIN code"),
  paymentMethod: z.enum(["upi", "cod"]),
  items: z.array(cartLineSchema).min(1, "Your cart is empty").max(MAX_CART_LINES),
  /** Client-generated key so double-clicks / retries never create two orders. */
  checkoutKey: z.string().min(16).max(64),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

/** UPI transaction reference (UTR): 8-30 letters/digits. Normalised to upper case. */
export const upiReferenceSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9]{8,30}$/, "Enter the 12-digit UTR / reference number from your UPI app"));
