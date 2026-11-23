import { clientIp, json } from "@/lib/request";
import { priceCart, type PricingRules } from "@/lib/pricing";
import { siteConfig } from "@/lib/site";
import { checkoutSchema } from "@/lib/validation/checkout";
import { getRazorpay, mockPaymentsEnabled, razorpayConfigured } from "@/lib/razorpay/client";
import { createServiceClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { allow } from "@/lib/supabase/rate-limit";
import { loadCatalogVariants } from "@/services/orders";

export const dynamic = "force-dynamic";

const RULES: PricingRules = {
  shippingFlatFee: siteConfig.shipping.flatFee,
  shippingFreeThreshold: siteConfig.shipping.freeThreshold,
  codEnabled: siteConfig.cod.enabled,
  codFee: siteConfig.cod.fee,
  codMaxOrderValue: siteConfig.cod.maxOrderValue,
};

const fail = (status: number, code: string, message: string, extra: object = {}) =>
  json({ ok: false, code, message, ...extra }, status);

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

  const online = input.paymentMethod === "razorpay";
  if (online && !razorpayConfigured() && !mockPaymentsEnabled()) {
    return fail(503, "payments_unavailable", "Online payment is not available right now.");
  }

  const db = createServiceClient();

  // 1. Server-side pricing from the database; the browser's prices are never used.
  const catalog = await loadCatalogVariants([...new Set(input.items.map((i) => i.variantId))]);
  const priced = priceCart(input.items, catalog, input.paymentMethod, RULES);
  if (!priced.ok) {
    if (priced.error) {
      return fail(409, priced.error, priced.error === "cod_limit_exceeded"
        ? "Cash on delivery isn't available for an order this size. Please pay online."
        : "Cash on delivery isn't available.");
    }
    return fail(409, "cart_problem", "Some items are no longer available.", { problems: priced.problems });
  }

  // 2. Atomic: re-verify prices under row lock, reserve stock, create the order.
  const { data, error } = await db.rpc("create_order", {
    p_checkout_key: input.checkoutKey,
    p_payment_method: input.paymentMethod,
    p_customer: { name: input.name, phone: input.phone, email: input.email ?? "" },
    p_address: {
      line1: input.addressLine1,
      line2: input.addressLine2 ?? "",
      landmark: input.landmark ?? "",
      city: input.city,
      state: input.state,
      pin: input.pinCode,
    },
    p_lines: priced.lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity, unit_price: l.unitPrice })),
    p_shipping: priced.shipping,
    p_cod_fee: priced.codFee,
  });

  if (error) {
    const m = error.message;
    if (m.includes("insufficient_stock") || m.includes("variant_unavailable") || m.includes("price_changed") || m.includes("variant_not_found")) {
      return fail(409, "cart_problem", "Some items changed while you were checking out. Please review your cart.");
    }
    if (m.includes("checkout_key_conflict")) return fail(409, "key_conflict", "Please refresh and try again.");
    console.error("create_order failed", error.code);
    return fail(500, "server_error", "We couldn't place your order. Please try again.");
  }

  const order = data as {
    id: string; order_number: string; public_token: string; total_amount: number;
    payment_status: string; razorpay_order_id: string | null; existing: boolean;
  };
  const base = { ok: true as const, orderNumber: order.order_number, token: order.public_token };

  if (!online) return json(base);

  // A retried request for an order that is already paid must not open a new payment.
  if (order.payment_status !== "pending" && order.payment_status !== "failed") {
    return json({ ...base, paid: true });
  }

  if (mockPaymentsEnabled()) return json({ ...base, mockPayment: true });

  // 3. Create (or reuse) the Razorpay order — secret stays on the server.
  try {
    let rzpOrderId = order.razorpay_order_id;
    if (!rzpOrderId) {
      const rzp = await getRazorpay().orders.create({
        amount: order.total_amount,
        currency: "INR",
        receipt: order.order_number,
        notes: { order_number: order.order_number },
      });
      rzpOrderId = rzp.id;
      const { error: linkErr } = await db.rpc("attach_razorpay_order", {
        p_order_id: order.id,
        p_razorpay_order_id: rzpOrderId,
      });
      if (linkErr) throw new Error("attach failed");
    }
    return json({
      ...base,
      razorpay: {
        keyId: process.env.RAZORPAY_KEY_ID!,
        orderId: rzpOrderId,
        amount: order.total_amount,
        currency: "INR",
      },
    });
  } catch {
    // Don't strand reserved stock if the gateway call failed.
    await db.rpc("cancel_order_system", { p_order_id: order.id, p_reason: "gateway_order_failed" });
    return fail(502, "gateway_error", "We couldn't start the payment. Please try again.");
  }
}
