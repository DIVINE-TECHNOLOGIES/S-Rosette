import { json } from "@/lib/request";
import { getRazorpay } from "@/lib/razorpay/client";
import { verifyPaymentSignature } from "@/lib/razorpay/signature";
import { createServiceClient } from "@/lib/supabase/admin";
import { verifyPaymentSchema } from "@/lib/validation/checkout";

export const dynamic = "force-dynamic";

/**
 * Called by the browser after Razorpay Checkout. The callback itself proves
 * nothing: we verify the HMAC signature, then ask Razorpay for the payment's real
 * status and amount, and only a captured payment is recorded as paid.
 * The webhook independently confirms the same thing.
 */
export async function POST(req: Request) {
  const parsed = verifyPaymentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, code: "validation" }, 400);
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = parsed.data;

  const db = createServiceClient();

  // The order id comes from OUR database, not blindly from the request.
  const { data: order } = await db
    .from("orders")
    .select("id, razorpay_order_id, total_amount")
    .eq("razorpay_order_id", orderId)
    .maybeSingle();
  if (!order) return json({ ok: false, code: "unknown_order" }, 404);

  const valid = verifyPaymentSignature({
    orderId: order.razorpay_order_id!,
    paymentId,
    signature,
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? "",
  });
  if (!valid) return json({ ok: false, code: "invalid_signature" }, 400);

  let payment: { id: string; order_id: string; amount: number | string; status: string };
  try {
    payment = (await getRazorpay().payments.fetch(paymentId)) as typeof payment;
  } catch {
    // Signature is valid; Razorpay lookup failed. The webhook will confirm.
    return json({ ok: true, status: "pending_confirmation" }, 202);
  }

  if (payment.order_id !== order.razorpay_order_id) {
    return json({ ok: false, code: "order_mismatch" }, 400);
  }
  if (payment.status !== "captured") {
    // e.g. "authorized": do NOT mark paid. Webhook records capture when it happens.
    return json({ ok: true, status: "pending_confirmation" }, 202);
  }

  const { data, error } = await db.rpc("record_payment_captured", {
    p_razorpay_order_id: orderId,
    p_razorpay_payment_id: paymentId,
    p_amount: Number(payment.amount),
    p_event_id: `verify:${paymentId}`,
    p_event_type: "client.verify",
    p_summary: { source: "verify_route", status: payment.status },
  });
  if (error) {
    console.error("record_payment_captured failed", error.code);
    return json({ ok: false, code: "server_error" }, 500);
  }
  return json({ ok: true, status: (data as { status: string }).status });
}
