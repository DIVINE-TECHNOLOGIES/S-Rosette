import { clientIp, json } from "@/lib/request";
import { getProvider } from "@/lib/payments/provider";
import { priceCart, type PricingRules } from "@/lib/pricing";
import { siteConfig } from "@/lib/site";
import { checkoutSchema } from "@/lib/validation/checkout";
import { createServiceClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { allow } from "@/lib/supabase/rate-limit";
import { mapDbError } from "@/services/payments";
import { getPaymentSettings } from "@/services/payment-settings";
import { loadCatalogVariants } from "@/services/orders";

export const dynamic = "force-dynamic";

const fail = (status: number, code: string, message: string, extra: object = {}) =>
  json({ ok: false, code, message, ...extra }, status);

/** POST /api/orders — create an order (UPI or COD). Prices come from the DB only. */
export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return fail(503, "store_not_configured", "The store is not accepting orders yet.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "bad_json", "Invalid request.");
  }
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return fail(400, "validation", "Please check your details and try again.");
  const input = parsed.data;

  if (!(await allow(`checkout:${clientIp(req)}`, 10, 600))) {
    return fail(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.");
  }

  const settings = await getPaymentSettings();
  if (!getProvider(input.paymentMethod).isAvailable(settings)) {
    return fail(409, "payment_method_disabled", "That payment method isn't available right now.");
  }

  const rules: PricingRules = {
    shippingFlatFee: siteConfig.shipping.flatFee,
    shippingFreeThreshold: siteConfig.shipping.freeThreshold,
    codEnabled: settings.codEnabled,
    codFee: siteConfig.cod.fee,
    codMaxOrderValue: siteConfig.cod.maxOrderValue,
  };

  // Server-side pricing from the database; the browser's prices are never used.
  const catalog = await loadCatalogVariants([...new Set(input.items.map((i) => i.variantId))]);
  const priced = priceCart(input.items, catalog, input.paymentMethod, rules);
  if (!priced.ok) {
    if (priced.error === "cod_limit_exceeded") {
      return fail(409, priced.error, "Cash on delivery isn't available for an order this size. Please pay by UPI.");
    }
    if (priced.error) return fail(409, priced.error, "That payment method isn't available.");
    return fail(409, "cart_problem", "Some items are no longer available.", { problems: priced.problems });
  }

  // Atomic: re-verifies prices under row lock, reserves stock, creates order + payment record.
  const { data, error } = await createServiceClient().rpc("create_order", {
    p_checkout_key: input.checkoutKey,
    p_payment_method: input.paymentMethod,
    p_customer: { name: input.name, phone: input.phone, email: input.email ?? "" },
    p_address: {
      line1: input.addressLine1, line2: input.addressLine2 ?? "", landmark: input.landmark ?? "",
      city: input.city, state: input.state, pin: input.pinCode,
    },
    p_lines: priced.lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity, unit_price: l.unitPrice })),
    p_shipping: priced.shipping,
    p_cod_fee: priced.codFee,
  });

  if (error) {
    const m = error.message;
    if (/insufficient_stock|variant_unavailable|price_changed|variant_not_found/.test(m)) {
      return fail(409, "cart_problem", "Some items changed while you were checking out. Please review your cart.");
    }
    if (m.includes("checkout_key_conflict")) return fail(409, "key_conflict", "Please refresh and try again.");
    const mapped = mapDbError(m);
    if (mapped.code !== "server_error") return fail(mapped.status, mapped.code, mapped.message);
    console.error("create_order failed", error.code);
    return fail(500, "server_error", "We couldn't place your order. Please try again.");
  }

  const order = data as { order_number: string; public_token: string; payment_method: string };
  return json({
    ok: true,
    orderNumber: order.order_number,
    token: order.public_token,
    paymentMethod: order.payment_method,
  });
}
