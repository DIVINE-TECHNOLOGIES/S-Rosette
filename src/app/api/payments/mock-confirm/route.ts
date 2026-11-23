import { json } from "@/lib/request";
import { mockPaymentsEnabled } from "@/lib/razorpay/client";
import { createServiceClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * DEVELOPMENT ONLY — NOT A REAL PAYMENT. Disabled in production builds and
 * whenever real Razorpay keys exist (see mockPaymentsEnabled).
 * Exists so the checkout UI can be exercised before Razorpay credentials exist.
 */
export async function POST(req: Request) {
  if (!mockPaymentsEnabled()) return json({ ok: false }, 404);

  const { orderNumber, token } = (await req.json().catch(() => ({}))) as { orderNumber?: string; token?: string };
  if (!orderNumber || !token) return json({ ok: false }, 400);

  const db = createServiceClient();
  const { data: o } = await db
    .from("orders")
    .select("id, total_amount, razorpay_order_id, payment_method")
    .eq("order_number", orderNumber)
    .eq("public_token", token)
    .maybeSingle();
  if (!o || o.payment_method !== "razorpay") return json({ ok: false }, 404);

  const mockOrderId = o.razorpay_order_id ?? `mock_order_${orderNumber}`;
  if (!o.razorpay_order_id) {
    await db.rpc("attach_razorpay_order", { p_order_id: o.id, p_razorpay_order_id: mockOrderId });
  }
  const { error } = await db.rpc("record_payment_captured", {
    p_razorpay_order_id: mockOrderId,
    p_razorpay_payment_id: `mock_pay_${orderNumber}`,
    p_amount: o.total_amount,
    p_event_id: `mock:${orderNumber}`,
    p_event_type: "mock.captured",
    p_summary: { mock: true },
  });
  return error ? json({ ok: false }, 500) : json({ ok: true });
}
